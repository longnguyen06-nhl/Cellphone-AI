import crypto from "crypto";
import type {
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SmemberTier,
  WarrantyRecord,
} from "@/types";
import { getPrismaClient } from "@/lib/prisma";
import { clearAiCache } from "@/lib/ai/cache";
import {
  ensureMetaInitialized,
  getMemoryStore,
  globalMeta,
  persistMemoryStore,
  type MemoryStoreState,
} from "./state";

export async function getOrders(filters?: { userId?: string; query?: string }): Promise<OrderRecord[]> {
  let list: OrderRecord[] = [];
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });
      if (rows.length > 0) {
        list = rows.map((o) => ({
          id: o.id,
          orderCode: o.orderCode,
          userId: o.userId ?? undefined,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          customerEmail: o.customerEmail ?? undefined,
          shippingAddress: o.shippingAddress,
          branchId: o.branchId ?? undefined,
          deliveryMethod: o.deliveryMethod as OrderRecord["deliveryMethod"],
          paymentMethod: o.paymentMethod as PaymentMethod,
          paymentStatus: o.paymentStatus as PaymentStatus,
          orderStatus: o.orderStatus as OrderStatus,
          subtotal: o.subtotal,
          smemberDiscount: o.smemberDiscount,
          voucherDiscount: o.voucherDiscount,
          tradeInCredit: o.tradeInCredit,
          totalAmount: o.totalAmount,
          voucherCode: o.voucherCode ?? undefined,
          items: o.items.map((it) => ({
            id: it.id,
            productId: it.productId,
            variantId: it.variantId ?? undefined,
            productName: it.productName,
            variantLabel: it.variantLabel,
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            imei: it.imei ?? undefined,
          })),
          createdAt: o.createdAt.toISOString(),
        }));
      }
    } catch (err) {
      console.error("[orders] prisma.order.create failed:", err);
    }
  }

  if (list.length === 0) {
    list = [...getMemoryStore().orders];
  }

  if (filters?.userId) {
    list = list.filter((o) => o.userId === filters.userId);
  }
  if (filters?.query) {
    const q = filters.query.trim().toLowerCase();
    list = list.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
    );
  }
  return list;
}

function generateUniqueImei(existingImeis: Set<string>): string {
  for (let i = 0; i < 20; i++) {
    const body = Array.from({ length: 13 }, () => Math.floor(Math.random() * 10)).join("");
    const candidate = `35${body}`;
    if (!existingImeis.has(candidate)) {
      existingImeis.add(candidate);
      return candidate;
    }
  }
  return `35${String(Date.now()).slice(-13)}`;
}

async function ensureOrderWarranties(
  store: MemoryStoreState,
  order: OrderRecord
): Promise<void> {
  if (order.orderStatus === "CANCELLED") return;
  const existingForOrder = store.warranties.filter((w) => w.orderCode === order.orderCode);
  if (existingForOrder.length > 0) {
    order.activatedImeis = existingForOrder.map((w) => w.imei);
    return;
  }

  const existingImeis = new Set(store.warranties.map((w) => w.imei));
  const now = new Date();
  const createdImeis: string[] = [];
  const prisma = getPrismaClient();

  for (const item of order.items) {
    const prod = store.products.find((p) => p.id === item.productId);
    const isMajorDevice =
      !prod || prod.compatibilityProfile.deviceClass !== "accessory" || item.unitPrice >= 1_000_000;
    if (!isMajorDevice) continue;

    const imei = item.imei || generateUniqueImei(existingImeis);
    item.imei = imei;
    createdImeis.push(imei);

    const extraMonths = item.warrantyPackage?.id.includes("24m")
      ? 24
      : item.warrantyPackage?.id.includes("15m")
      ? 15
      : item.warrantyPackage?.id === "brand-care-plus"
      ? 24
      : 12;
    const expiry = new Date(now);
    expiry.setMonth(expiry.getMonth() + extraMonths);

    const serialNumber = `CPS${order.orderCode.slice(-5)}${imei.slice(-4)}`;
    const record: WarrantyRecord = {
      id: `war-${crypto.randomUUID().slice(0, 10)}`,
      imei,
      serialNumber,
      orderCode: order.orderCode,
      productName: item.productName,
      variantLabel: item.warrantyPackage
        ? `${item.variantLabel} (+ ${item.warrantyPackage.title})`
        : item.variantLabel,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      purchaseDate: now.toISOString(),
      warrantyExpiry: expiry.toISOString(),
      status: "ACTIVE",
      repairHistory: [
        {
          date: now.toISOString().slice(0, 10),
          center: "Hệ thống CellphoneS — CareS",
          issue: `Kích hoạt bảo hành điện tử đơn ${order.orderCode} (${extraMonths} tháng)`,
          resolution: item.warrantyPackage
            ? `Đã gắn gói ${item.warrantyPackage.title}`
            : "Đã kích hoạt chính hãng 1 đổi 1 trong 30 ngày",
        },
      ],
    };

    store.warranties.unshift(record);
    if (prisma) {
      try {
        await prisma.warrantyRecord.create({
          data: {
            id: record.id,
            imei: record.imei,
            serialNumber: record.serialNumber,
            productName: record.productName,
            variantLabel: record.variantLabel,
            customerName: record.customerName,
            customerPhone: record.customerPhone,
            purchaseDate: now,
            warrantyExpiry: expiry,
            status: "ACTIVE",
            repairHistory: record.repairHistory as unknown as object,
          },
        });
      } catch {
        // continue with local persistent store
      }
    }
  }

  if (createdImeis.length > 0) {
    order.activatedImeis = createdImeis;
  }
}

async function applyUserSmemberCredit(
  store: MemoryStoreState,
  userId: string,
  deltaAmount: number
): Promise<void> {
  const user = store.users.find((u) => u.id === userId);
  if (user) {
    user.totalSpent = Math.max(0, user.totalSpent + deltaAmount);
    user.smemberPoints = Math.max(0, user.smemberPoints + Math.round(deltaAmount / 10_000));
    if (user.totalSpent >= 50_000_000) user.smemberTier = "S_VIP";
    else if (user.totalSpent >= 15_000_000) user.smemberTier = "S_MEM";
    else user.smemberTier = "S_NEW";
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const dbUser = await prisma.user.findUnique({ where: { id: userId } });
      if (dbUser) {
        const nextSpent = Math.max(0, dbUser.totalSpent + deltaAmount);
        const nextPoints = Math.max(0, dbUser.smemberPoints + Math.round(deltaAmount / 10_000));
        const nextTier =
          nextSpent >= 50_000_000 ? "S_VIP" : nextSpent >= 15_000_000 ? "S_MEM" : "S_NEW";
        await prisma.user.update({
          where: { id: userId },
          data: {
            totalSpent: nextSpent,
            smemberPoints: nextPoints,
            smemberTier: nextTier,
          },
        });
      }
    } catch {
      // ignore if DB unavailable
    }
  }
}

export async function createOrderRecord(
  input: Omit<OrderRecord, "id" | "orderCode" | "createdAt">
): Promise<OrderRecord> {
  const now = new Date();
  const store = getMemoryStore();
  ensureMetaInitialized();

  const existingCodes = new Set(store.orders.map((o) => o.orderCode));
  let orderCode = "";
  for (let attempt = 0; attempt < 10; attempt++) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    const candidate = `CPS-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}-${rand}`;
    if (!existingCodes.has(candidate)) {
      orderCode = candidate;
      break;
    }
  }
  if (!orderCode) {
    orderCode = `CPS-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}-${String(Date.now()).slice(-6)}`;
  }

  // Xác định chi nhánh xuất kho (PICKUP dùng branchId; DELIVERY dùng chi nhánh còn nhiều hàng nhất)
  let deductedBranchId = input.branchId;
  if (!deductedBranchId && input.items[0]) {
    const firstProd = store.products.find((p) => p.id === input.items[0].productId);
    const firstVar = firstProd?.variants.find((v) => v.id === input.items[0].variantId);
    if (firstVar?.branchStock) {
      const sorted = Object.entries(firstVar.branchStock).sort((a, b) => b[1] - a[1]);
      deductedBranchId = sorted[0]?.[0];
    }
  }

  const created: OrderRecord = {
    ...input,
    deductedBranchId,
    id: `ord-${crypto.randomUUID().slice(0, 12)}`,
    orderCode,
    createdAt: now.toISOString(),
  };

  // Trừ tồn kho tổng + tồn kho chi nhánh + tăng flashSaleSold (đồng bộ cả Memory & Prisma)
  const prisma = getPrismaClient();
  for (const item of created.items) {
    const prod = store.products.find((p) => p.id === item.productId);
    const variant = prod?.variants.find((v) => v.id === item.variantId);
    if (variant) {
      variant.stockTotal = Math.max(0, variant.stockTotal - item.quantity);
      const targetBr =
        deductedBranchId && variant.branchStock[deductedBranchId] !== undefined
          ? deductedBranchId
          : Object.entries(variant.branchStock).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (targetBr && variant.branchStock[targetBr] !== undefined) {
        variant.branchStock[targetBr] = Math.max(0, variant.branchStock[targetBr] - item.quantity);
      }
      if (prod?.isFlashSale) {
        prod.flashSaleSold = Math.min(
          Math.max(prod.flashSaleQuota, prod.flashSaleSold + item.quantity),
          prod.flashSaleSold + item.quantity
        );
      }
      if (prisma) {
        try {
          await prisma.productVariant.update({
            where: { id: variant.id },
            data: { stockTotal: variant.stockTotal },
          });
          if (targetBr && variant.branchStock[targetBr] !== undefined) {
            await prisma.branchInventory.updateMany({
              where: { variantId: variant.id, branchId: targetBr },
              data: { quantity: variant.branchStock[targetBr] },
            });
          }
          if (prod?.isFlashSale) {
            await prisma.product.update({
              where: { id: prod.id },
              data: { flashSaleSold: prod.flashSaleSold },
            });
          }
        } catch {
          // continue
        }
      }
    }
  }

  // Kích hoạt bảo hành điện tử ngay cho đơn đã thanh toán hoặc xác nhận
  if (
    created.paymentStatus === "PAID" ||
    created.orderStatus === "CONFIRMED" ||
    created.orderStatus === "DELIVERED"
  ) {
    await ensureOrderWarranties(store, created);
  }

  if (prisma) {
    try {
      await prisma.order.create({
        data: {
          id: created.id,
          orderCode: created.orderCode,
          userId: created.userId,
          customerName: created.customerName,
          customerPhone: created.customerPhone,
          customerEmail: created.customerEmail,
          shippingAddress: created.shippingAddress,
          branchId: created.branchId,
          deliveryMethod: created.deliveryMethod,
          paymentMethod: created.paymentMethod,
          paymentStatus: created.paymentStatus,
          orderStatus: created.orderStatus,
          subtotal: created.subtotal,
          smemberDiscount: created.smemberDiscount,
          voucherDiscount: created.voucherDiscount + (created.bundleDiscount || 0),
          tradeInCredit: created.tradeInCredit,
          totalAmount: created.totalAmount,
          voucherCode: created.voucherCode,
          items: {
            create: created.items.map((it) => ({
              id: it.id,
              productId: it.productId,
              variantId: it.variantId,
              productName: it.productName,
              variantLabel: it.variantLabel,
              unitPrice: it.unitPrice,
              quantity: it.quantity,
              imei: it.imei,
            })),
          },
        },
      });
    } catch (err) {
      console.error("[orders] prisma.order.create failed:", err);
    }
  }

  store.orders.unshift(created);

  // Chỉ cộng điểm Smember khi đơn ĐÃ THANH TOÁN
  if (created.userId && created.paymentStatus === "PAID") {
    globalMeta.__cpsCreditedOrders!.add(created.id);
    await applyUserSmemberCredit(store, created.userId, created.totalAmount);
  }

  persistMemoryStore();
  void clearAiCache();
  return created;
}

export async function updateOrderStatusRecord(
  orderId: string,
  orderStatus: OrderStatus,
  paymentStatus?: PaymentStatus
): Promise<OrderRecord | null> {
  let dbUpdated: OrderRecord | null = null;
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const existing = await prisma.order.findFirst({
        where: { OR: [{ id: orderId }, { orderCode: orderId }] },
      });
      if (existing) {
        const updatedRow = await prisma.order.update({
          where: { id: existing.id },
          data: {
            orderStatus,
            ...(paymentStatus ? { paymentStatus } : {}),
          },
          include: { items: true },
        });
        dbUpdated = {
          id: updatedRow.id,
          orderCode: updatedRow.orderCode,
          userId: updatedRow.userId ?? undefined,
          customerName: updatedRow.customerName,
          customerPhone: updatedRow.customerPhone,
          customerEmail: updatedRow.customerEmail ?? undefined,
          shippingAddress: updatedRow.shippingAddress,
          branchId: updatedRow.branchId ?? undefined,
          deliveryMethod: updatedRow.deliveryMethod as OrderRecord["deliveryMethod"],
          paymentMethod: updatedRow.paymentMethod as PaymentMethod,
          paymentStatus: updatedRow.paymentStatus as PaymentStatus,
          orderStatus: updatedRow.orderStatus as OrderStatus,
          subtotal: updatedRow.subtotal,
          smemberDiscount: updatedRow.smemberDiscount,
          voucherDiscount: updatedRow.voucherDiscount,
          tradeInCredit: updatedRow.tradeInCredit,
          totalAmount: updatedRow.totalAmount,
          voucherCode: updatedRow.voucherCode ?? undefined,
          items: updatedRow.items.map((it) => ({
            id: it.id,
            productId: it.productId,
            variantId: it.variantId ?? undefined,
            productName: it.productName,
            variantLabel: it.variantLabel,
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            imei: it.imei ?? undefined,
          })),
          createdAt: updatedRow.createdAt.toISOString(),
        };
      }
    } catch {
      // fallback to memory store
    }
  }

  const store = getMemoryStore();
  ensureMetaInitialized();
  const order = store.orders.find((o) => o.id === orderId || o.orderCode === orderId);
  if (order) {
    const prevOrderStatus = order.orderStatus;
    const prevPaymentStatus = order.paymentStatus;
    order.orderStatus = orderStatus;
    if (paymentStatus) order.paymentStatus = paymentStatus;

    // Cộng điểm Smember ĐÚNG 1 LẦN khi đơn chuyển sang PAID hoặc DELIVERED
    const becomingPaid =
      (prevPaymentStatus !== "PAID" && paymentStatus === "PAID") ||
      (prevOrderStatus !== "DELIVERED" && orderStatus === "DELIVERED");
    if (becomingPaid && order.userId && !globalMeta.__cpsCreditedOrders!.has(order.id)) {
      globalMeta.__cpsCreditedOrders!.add(order.id);
      await applyUserSmemberCredit(store, order.userId, order.totalAmount);
    }

    // Tự động kích hoạt bảo hành điện tử khi đơn xác nhận / thanh toán / giao thành công
    if (
      orderStatus !== "CANCELLED" &&
      (order.paymentStatus === "PAID" ||
        orderStatus === "CONFIRMED" ||
        orderStatus === "DELIVERED")
    ) {
      await ensureOrderWarranties(store, order);
    }

    // Hoàn lại tồn kho tổng + chi nhánh + flashSaleSold ĐÚNG 1 LẦN khi hủy đơn
    if (
      prevOrderStatus !== "CANCELLED" &&
      orderStatus === "CANCELLED" &&
      !globalMeta.__cpsRestoredCancelledOrders!.has(order.id)
    ) {
      globalMeta.__cpsRestoredCancelledOrders!.add(order.id);
      for (const item of order.items) {
        const prod = store.products.find((p) => p.id === item.productId);
        const variant = prod?.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.stockTotal += item.quantity;
          const restoreBr =
            order.deductedBranchId && variant.branchStock[order.deductedBranchId] !== undefined
              ? order.deductedBranchId
              : order.branchId && variant.branchStock[order.branchId] !== undefined
              ? order.branchId
              : Object.keys(variant.branchStock)[0];
          if (restoreBr && variant.branchStock[restoreBr] !== undefined) {
            variant.branchStock[restoreBr] += item.quantity;
          }
          if (prod?.isFlashSale) {
            prod.flashSaleSold = Math.max(0, prod.flashSaleSold - item.quantity);
          }
          if (prisma) {
            try {
              await prisma.productVariant.update({
                where: { id: variant.id },
                data: { stockTotal: variant.stockTotal },
              });
              if (restoreBr && variant.branchStock[restoreBr] !== undefined) {
                await prisma.branchInventory.updateMany({
                  where: { variantId: variant.id, branchId: restoreBr },
                  data: { quantity: variant.branchStock[restoreBr] },
                });
              }
            } catch {
              // continue
            }
          }
        }
      }
      // Hoàn điểm Smember nếu đơn đã từng được cộng điểm
      if (order.userId && globalMeta.__cpsCreditedOrders!.has(order.id)) {
        globalMeta.__cpsCreditedOrders!.delete(order.id);
        await applyUserSmemberCredit(store, order.userId, -order.totalAmount);
      }
    }

    persistMemoryStore();
    void clearAiCache();
    return order;
  }

  return dbUpdated;
}
