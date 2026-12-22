import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  createOrderRecord,
  getBranches,
  getOrders,
  getProducts,
  getTradeInEstimateById,
  getVouchers,
  markTradeInEstimateRedeemed,
  updateOrderStatusRecord,
} from "@/lib/data-store";
import { computeCartBundleSavings } from "@/lib/ai/algorithms";
import { calcSmemberDiscount, getEffectiveVariantPrice } from "@/lib/format";
import { findCarePackageForProduct } from "@/lib/care-packages";
import type {
  CompanyInvoiceInfo,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types";

export const dynamic = "force-dynamic";

const VALID_PAYMENT_METHODS: PaymentMethod[] = ["COD", "VNPAY_QR", "MOMO_QR", "INSTALLMENT"];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SHIPPING",
  "DELIVERED",
  "CANCELLED",
];
const VALID_PAYMENT_STATUSES: PaymentStatus[] = ["PENDING", "PAID", "FAILED"];

const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"],
  SHIPPING: ["SHIPPING", "DELIVERED", "CANCELLED"],
  DELIVERED: ["DELIVERED"],
  CANCELLED: ["CANCELLED"],
};

const globalLock = globalThis as unknown as {
  __cpsClaimingTradeIns?: Set<string>;
};
function getClaimingTradeIns(): Set<string> {
  if (!globalLock.__cpsClaimingTradeIns) {
    globalLock.__cpsClaimingTradeIns = new Set<string>();
  }
  return globalLock.__cpsClaimingTradeIns;
}

function maskGuestOrder(ord: OrderRecord): OrderRecord {
  const parts = ord.customerName.trim().split(/\s+/).filter(Boolean);
  const maskedName =
    parts.length > 1 ? `${parts[0]} *** ${parts[parts.length - 1]}` : "Khách hàng";
  const digits = ord.customerPhone.replace(/\D/g, "");
  const maskedPhone =
    digits.length >= 7 ? `${digits.slice(0, 3)}****${digits.slice(-3)}` : "***";
  return {
    ...ord,
    customerName: maskedName,
    customerPhone: maskedPhone,
    customerEmail: undefined,
    orderNote: undefined,
    companyInvoice: ord.companyInvoice
      ? { companyName: "Đã đăng ký xuất hóa đơn VAT công ty", taxId: "***" }
      : undefined,
    shippingAddress: ord.deliveryMethod === "PICKUP" ? ord.shippingAddress : "Địa chỉ giao hàng đã ẩn vì bảo mật",
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").trim();
  const mine = searchParams.get("mine") === "true";
  const user = await getCurrentUser();

  // 1. Admin sees everything with optional search
  if (user?.role === "ADMIN" && !mine) {
    const orders = await getOrders({ query: query || undefined });
    return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
  }

  // 2. Authenticated user's own orders
  if (mine) {
    if (!user) {
      return NextResponse.json({ orders: [] }, { headers: { "Cache-Control": "no-store" } });
    }
    const orders = await getOrders({ query: query || undefined, userId: user.id });
    return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
  }

  // 3. Public / non-admin lookup: NEVER dump full order list; require exact orderCode or exact 10-11 digit phone
  if (!query) {
    if (user) {
      const orders = await getOrders({ userId: user.id });
      return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ orders: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const isExactOrderCode = /^CPS-\d{6}-\d{4,6}$/i.test(query);
  const isExactPhone = /^(?:0|\+84)\d{9,10}$/.test(query.replace(/\s+/g, ""));
  if (!isExactOrderCode && !isExactPhone) {
    return NextResponse.json({ orders: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const normalizedQuery = query.replace(/\s+/g, "").toUpperCase();
  const candidates = await getOrders({ query });
  const exactMatches = candidates.filter((o) =>
    isExactOrderCode
      ? o.orderCode.toUpperCase() === normalizedQuery
      : o.customerPhone.replace(/\s+/g, "").toUpperCase() === normalizedQuery
  );

  const sanitized = exactMatches.map((o) =>
    user && o.userId && o.userId === user.id ? o : maskGuestOrder(o)
  );

  return NextResponse.json({ orders: sanitized }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu đơn hàng không hợp lệ" }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Payload đơn hàng không hợp lệ" }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;

  let lockedEstimateId: string | undefined;
  try {
    const user = await getCurrentUser();
    const rawItems = body.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 30) {
      return NextResponse.json({ error: "Giỏ hàng trống hoặc vượt quá 30 dòng sản phẩm" }, { status: 400 });
    }

    const customerName = String(body.customerName || user?.name || "").trim();
    const customerPhone = String(body.customerPhone || user?.phone || "").trim();
    if (customerName.length < 2 || customerPhone.replace(/\D/g, "").length < 9) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ Họ tên và Số điện thoại hợp lệ (>= 9 chữ số)" },
        { status: 400 }
      );
    }

    // 1. Xác thực sản phẩm, gộp trùng variant, kiểm tra tồn kho (tổng & chi nhánh PICKUP) và gói bảo hành phía Server
    const [catalog, branches] = await Promise.all([getProducts(), getBranches()]);
    const deliveryMethod = body.deliveryMethod === "PICKUP" ? "PICKUP" : "DELIVERY_2H";
    let branchId: string | undefined;
    if (deliveryMethod === "PICKUP") {
      const requestedBranch = body.branchId ? String(body.branchId) : "br-hn-1";
      const validBranch = branches.find((b) => b.id === requestedBranch);
      branchId = validBranch ? validBranch.id : branches[0]?.id || "br-hn-1";
    }

    const catalogMap = new Map(catalog.map((p) => [p.id, p]));
    const mergedByKey = new Map<
      string,
      {
        productId: string;
        variantId?: string;
        qty: number;
        labelFallback: string;
        warrantyPackageId?: string;
      }
    >();

    for (const raw of rawItems) {
      if (!raw || typeof raw !== "object") {
        return NextResponse.json({ error: "Dữ liệu sản phẩm trong giỏ không hợp lệ" }, { status: 400 });
      }
      const it = raw as Partial<OrderItemRecord> & { warrantyPackageId?: string };
      const qty = Number(it.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
        return NextResponse.json({ error: "Số lượng sản phẩm không hợp lệ (1–99)" }, { status: 400 });
      }
      const productId = String(it.productId || "");
      const variantId = it.variantId ? String(it.variantId) : undefined;
      const warrantyPackageId =
        typeof it.warrantyPackageId === "string"
          ? it.warrantyPackageId.trim()
          : it.warrantyPackage?.id
          ? String(it.warrantyPackage.id).trim()
          : undefined;
      const key = `${productId}::${variantId || ""}`;
      const prev = mergedByKey.get(key);
      const nextQty = (prev?.qty || 0) + qty;
      if (nextQty > 99) {
        return NextResponse.json(
          { error: "Tổng số lượng mỗi phiên bản không vượt quá 99 sản phẩm" },
          { status: 400 }
        );
      }
      mergedByKey.set(key, {
        productId,
        variantId,
        qty: nextQty,
        labelFallback: String(it.variantLabel || "Tiêu chuẩn"),
        warrantyPackageId: warrantyPackageId || prev?.warrantyPackageId,
      });
    }

    const validatedItems: OrderItemRecord[] = [];
    let warrantyTotal = 0;
    let idx = 0;
    for (const entry of mergedByKey.values()) {
      const product = catalogMap.get(entry.productId);
      if (!product) {
        return NextResponse.json(
          { error: `Sản phẩm không tồn tại trong hệ thống (${entry.productId})` },
          { status: 400 }
        );
      }

      const variant = entry.variantId
        ? product.variants.find((v) => v.id === entry.variantId)
        : product.variants[0];
      if (!variant) {
        return NextResponse.json(
          { error: `Phiên bản đã chọn của "${product.name}" không còn hợp lệ` },
          { status: 400 }
        );
      }
      if (variant.stockTotal < entry.qty) {
        return NextResponse.json(
          {
            error: `"${product.name}" (${variant.storage} - ${variant.colorName}) hiện chỉ còn ${variant.stockTotal} sản phẩm trong kho`,
          },
          { status: 409 }
        );
      }
      if (deliveryMethod === "PICKUP" && branchId && variant.branchStock[branchId] !== undefined) {
        const brStock = variant.branchStock[branchId];
        if (brStock < entry.qty) {
          const brName = branches.find((b) => b.id === branchId)?.name || "chi nhánh đã chọn";
          return NextResponse.json(
            {
              error: `"${product.name}" (${variant.storage} - ${variant.colorName}) tại ${brName} hiện chỉ còn ${brStock} sản phẩm — vui lòng chọn chi nhánh khác hoặc Giao hàng tận nơi.`,
            },
            { status: 409 }
          );
        }
      }

      const authoritativePrice = getEffectiveVariantPrice(product, variant.price);

      // Xác thực & tính giá gói bảo hành mở rộng chuẩn phía Server
      const carePkg = findCarePackageForProduct(product, authoritativePrice, entry.warrantyPackageId);
      const verifiedWarranty = carePkg
        ? { id: carePkg.id, title: carePkg.title, price: carePkg.price }
        : undefined;
      if (verifiedWarranty) {
        warrantyTotal += verifiedWarranty.price * entry.qty;
      }

      validatedItems.push({
        id: `oi-${Date.now()}-${idx++}`,
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        variantLabel: `${variant.storage} - ${variant.colorName}`,
        unitPrice: authoritativePrice,
        quantity: entry.qty,
        warrantyPackage: verifiedWarranty,
      });
    }

    const itemsSubtotal = validatedItems.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
    const subtotal = itemsSubtotal + warrantyTotal;

    // 2. Giảm giá Combo Phụ kiện chuẩn phía Server (khớp 100% giá ưu đãi trên PDP!)
    const bundleSavings = computeCartBundleSavings(
      validatedItems.map((it) => ({ productId: it.productId, quantity: it.quantity })),
      catalog
    );
    const bundleDiscount = Math.min(itemsSubtotal, bundleSavings.totalBundleDiscount);

    // 3. Ưu đãi Smember (gồm S-Student / S-Business thật!) & Voucher còn hạn
    const afterBundle = Math.max(0, itemsSubtotal - bundleDiscount);
    const smemberDiscount = user
      ? calcSmemberDiscount(afterBundle, user.smemberTier, {
          isStudent: user.isStudent,
          isBusiness: user.isBusiness,
        })
      : 0;

    let voucherDiscount = 0;
    let appliedCode: string | undefined;
    const rawVoucher = typeof body.voucherCode === "string" ? body.voucherCode.trim() : "";
    if (rawVoucher) {
      const vouchers = await getVouchers();
      const found = vouchers.find((v) => v.code.toUpperCase() === rawVoucher.toUpperCase());
      if (!found) {
        return NextResponse.json(
          { error: `Mã giảm giá "${rawVoucher.toUpperCase()}" không tồn tại, đã tạm ngưng hoặc hết hạn.` },
          { status: 400 }
        );
      }
      if (itemsSubtotal < found.minOrderAmount) {
        return NextResponse.json(
          {
            error: `Mã ${found.code} yêu cầu tiền hàng tối thiểu ${found.minOrderAmount.toLocaleString("vi-VN")}đ.`,
          },
          { status: 400 }
        );
      }
      appliedCode = found.code;
      if (found.discountType === "FIXED") {
        voucherDiscount = Math.min(found.discountValue, Math.max(0, afterBundle - smemberDiscount));
      } else {
        const pct = Math.round((afterBundle * found.discountValue) / 100);
        voucherDiscount = found.maxDiscount ? Math.min(pct, found.maxDiscount) : pct;
      }
    }

    // 4. BẢO MẬT THU CŨ ĐỔI MỚI + KHÓA ĐỒNG BỘ CHỐNG TOCTOU DOUBLE-REDEMPTION
    let tradeInCredit = 0;
    let verifiedEstimateId: string | undefined;
    const rawEstimateId =
      typeof body.tradeInEstimateId === "string" ? body.tradeInEstimateId.trim() : "";
    if (rawEstimateId) {
      const claimSet = getClaimingTradeIns();
      if (claimSet.has(rawEstimateId)) {
        return NextResponse.json(
          {
            code: "INVALID_TRADE_IN",
            error: "Suất định giá Thu cũ này đang được xử lý ở giao dịch khác — vui lòng chờ giây lát.",
          },
          { status: 409 }
        );
      }
      claimSet.add(rawEstimateId);
      lockedEstimateId = rawEstimateId;

      const estimate = await getTradeInEstimateById(rawEstimateId);
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const hasEligibleDevice = validatedItems.some((it) => {
        const p = catalogMap.get(it.productId);
        return (
          p &&
          ["phone", "laptop", "tablet", "watch"].includes(p.compatibilityProfile.deviceClass) &&
          it.unitPrice >= 3_000_000
        );
      });

      const ownerValid = !estimate?.userId || (Boolean(user) && estimate.userId === user!.id);
      if (
        !estimate ||
        estimate.redeemedOrderId ||
        Date.now() - Date.parse(estimate.createdAt) > sevenDaysMs ||
        !hasEligibleDevice ||
        !ownerValid
      ) {
        return NextResponse.json(
          {
            code: "INVALID_TRADE_IN",
            error:
              "Suất định giá Thu cũ đổi mới không hợp lệ, đã sử dụng, hết hạn 7 ngày hoặc giỏ hàng chưa có máy hợp lệ từ 3 triệu — vui lòng định giá lại hoặc bỏ trợ giá trước khi đặt hàng.",
          },
          { status: 400 }
        );
      }

      const maxApplicable = Math.max(0, afterBundle - smemberDiscount - voucherDiscount);
      tradeInCredit = Math.min(maxApplicable, estimate.estimatedValue + estimate.bonusSubsidy);
      verifiedEstimateId = estimate.id;
    }

    const totalAmount = Math.max(
      0,
      subtotal - bundleDiscount - smemberDiscount - voucherDiscount - tradeInCredit
    );
    const reqMethod = String(body.paymentMethod || "COD") as PaymentMethod;
    const paymentMethod: PaymentMethod = VALID_PAYMENT_METHODS.includes(reqMethod)
      ? reqMethod
      : "COD";

    // Ghi chú & Hóa đơn VAT công ty (đồng bộ từ /gio-hang -> Backend -> /tra-cuu-don-hang & /admin)
    const orderNote =
      typeof body.orderNote === "string" && body.orderNote.trim()
        ? body.orderNote.trim().slice(0, 300)
        : undefined;
    let companyInvoice: CompanyInvoiceInfo | undefined;
    if (body.companyInvoice && typeof body.companyInvoice === "object" && !Array.isArray(body.companyInvoice)) {
      const ci = body.companyInvoice as Record<string, unknown>;
      const cName = String(ci.companyName || "").trim().slice(0, 140);
      const taxId = String(ci.taxId || "").trim().slice(0, 40);
      const cAddr = String(ci.companyAddress || "").trim().slice(0, 220);
      if (cName && taxId) {
        companyInvoice = {
          companyName: cName,
          taxId,
          companyAddress: cAddr || undefined,
        };
      }
    }

    // TUYỆT ĐỐI không tự đánh dấu PAID nếu totalAmount === 0 nhờ tradeInCredit (phải chờ kiểm tra máy cũ tại cửa hàng!)
    const canAutoMarkPaid = totalAmount === 0 && tradeInCredit === 0;

    const order = await createOrderRecord({
      userId: user?.id,
      customerName,
      customerPhone,
      customerEmail: body.customerEmail ? String(body.customerEmail).trim() : user?.email,
      shippingAddress: String(body.shippingAddress || "Nhận tại cửa hàng CellphoneS").trim(),
      branchId,
      deliveryMethod,
      paymentMethod,
      paymentStatus: canAutoMarkPaid ? "PAID" : "PENDING",
      orderStatus: canAutoMarkPaid ? "CONFIRMED" : "PENDING",
      subtotal,
      warrantyTotal: warrantyTotal > 0 ? warrantyTotal : undefined,
      bundleDiscount: bundleDiscount > 0 ? bundleDiscount : undefined,
      smemberDiscount,
      voucherDiscount,
      tradeInCredit,
      totalAmount,
      voucherCode: appliedCode,
      orderNote,
      companyInvoice,
      items: validatedItems,
    });

    if (verifiedEstimateId) {
      await markTradeInEstimateRedeemed(verifiedEstimateId, order.id);
    }

    revalidatePath("/", "layout");
    return NextResponse.json(
      { ok: true, order, bundleDiscount, warrantyTotal, appliedTradeInEstimateId: verifiedEstimateId },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tạo đơn hàng" },
      { status: 500 }
    );
  } finally {
    if (lockedEstimateId) {
      getClaimingTradeIns().delete(lockedEstimateId);
    }
  }
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền cập nhật đơn hàng" },
      { status: 403 }
    );
  }

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;

  try {
    const orderId = String(body.orderId || "").trim();
    const orderStatus = String(body.orderStatus || "") as OrderStatus;
    const paymentStatus = body.paymentStatus
      ? (String(body.paymentStatus) as PaymentStatus)
      : undefined;

    if (!orderId || !VALID_ORDER_STATUSES.includes(orderStatus)) {
      return NextResponse.json({ error: "Trạng thái đơn hàng không hợp lệ" }, { status: 400 });
    }
    if (paymentStatus && !VALID_PAYMENT_STATUSES.includes(paymentStatus)) {
      return NextResponse.json({ error: "Trạng thái thanh toán không hợp lệ" }, { status: 400 });
    }

    const allOrders = await getOrders();
    const existing = allOrders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
    }
    const allowed = ALLOWED_STATUS_TRANSITIONS[existing.orderStatus] || [];
    if (!allowed.includes(orderStatus)) {
      return NextResponse.json(
        {
          error: `Không thể chuyển trạng thái đơn từ ${existing.orderStatus} sang ${orderStatus}`,
        },
        { status: 409 }
      );
    }

    const updated = await updateOrderStatusRecord(existing.id, orderStatus, paymentStatus);
    if (!updated) {
      return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
    }
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi cập nhật đơn hàng" },
      { status: 400 }
    );
  }
}
