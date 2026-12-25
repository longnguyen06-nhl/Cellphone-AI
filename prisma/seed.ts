import { PrismaClient } from "@prisma/client";
import { SEED_BRANDS, SEED_CATEGORIES, SEED_PRODUCTS } from "../src/data/seed-catalog";
import {
  SEED_BRANCHES,
  SEED_ORDERS,
  SEED_REVIEWS,
  SEED_USERS,
  SEED_VOUCHERS,
  SEED_WARRANTIES,
} from "../src/data/seed-extras";

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Đang nạp dữ liệu mẫu CellphoneS AI vào PostgreSQL...");

  for (const cat of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: { name: cat.name, icon: cat.icon, sortOrder: cat.sortOrder },
      create: cat,
    });
  }

  for (const brand of SEED_BRANDS) {
    await prisma.brand.upsert({
      where: { id: brand.id },
      update: { name: brand.name },
      create: brand,
    });
  }

  for (const branch of SEED_BRANCHES) {
    await prisma.branch.upsert({
      where: { id: branch.id },
      update: { name: branch.name, address: branch.address, phone: branch.phone },
      create: branch,
    });
  }

  for (const user of SEED_USERS) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, smemberTier: user.smemberTier },
      create: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        passwordHash: user.passwordHash,
        role: user.role,
        smemberTier: user.smemberTier,
        smemberPoints: user.smemberPoints,
        totalSpent: user.totalSpent,
      },
    });
  }

  for (const v of SEED_VOUCHERS) {
    await prisma.voucher.upsert({
      where: { code: v.code },
      update: { title: v.title, active: v.active },
      create: {
        id: v.id,
        code: v.code,
        title: v.title,
        discountType: v.discountType,
        discountValue: v.discountValue,
        maxDiscount: v.maxDiscount,
        minOrderAmount: v.minOrderAmount,
        active: v.active,
        expiresAt: v.expiresAt ? new Date(v.expiresAt) : null,
      },
    });
  }

  for (const p of SEED_PRODUCTS) {
    await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        basePrice: p.basePrice,
        originalPrice: p.originalPrice,
        isFlashSale: p.isFlashSale,
        flashSalePrice: p.flashSalePrice,
      },
      create: {
        id: p.id,
        slug: p.slug,
        name: p.name,
        brandId: p.brandId,
        categoryId: p.categoryId,
        shortDescription: p.shortDescription,
        description: p.description,
        thumbnail: p.thumbnail,
        gallery: p.gallery,
        specs: p.specs,
        highlights: p.highlights,
        needTags: p.needTags,
        basePrice: p.basePrice,
        originalPrice: p.originalPrice,
        isFlashSale: p.isFlashSale,
        flashSalePrice: p.flashSalePrice,
        flashSaleQuota: p.flashSaleQuota,
        flashSaleSold: p.flashSaleSold,
        isFeatured: p.isFeatured,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        compatibilityProfile: p.compatibilityProfile as unknown as object,
      },
    });

    for (const v of p.variants) {
      await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: { price: v.price, stockTotal: v.stockTotal },
        create: {
          id: v.id,
          productId: p.id,
          sku: v.sku,
          storage: v.storage,
          colorName: v.colorName,
          colorHex: v.colorHex,
          imageUrl: v.imageUrl,
          price: v.price,
          originalPrice: v.originalPrice,
          stockTotal: v.stockTotal,
        },
      });

      for (const [branchId, quantity] of Object.entries(v.branchStock)) {
        await prisma.branchInventory.upsert({
          where: { branchId_variantId: { branchId, variantId: v.id } },
          update: { quantity },
          create: { id: `${branchId}::${v.id}`, branchId, variantId: v.id, quantity },
        });
      }
    }
  }

  for (const r of SEED_REVIEWS) {
    await prisma.review.upsert({
      where: { id: r.id },
      update: {},
      create: {
        id: r.id,
        productId: r.productId,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        isVerifiedPurchase: r.isVerifiedPurchase,
        aiSentiment: r.aiSentiment,
        aiSpamScore: r.aiSpamScore,
        aiFlagged: r.aiFlagged,
        aiFlagReason: r.aiFlagReason,
        aspectScores: r.aspectScores as unknown as object | undefined,
        createdAt: new Date(r.createdAt),
      },
    });
  }

  for (const w of SEED_WARRANTIES) {
    await prisma.warrantyRecord.upsert({
      where: { imei: w.imei },
      update: {},
      create: {
        id: w.id,
        imei: w.imei,
        serialNumber: w.serialNumber,
        productName: w.productName,
        variantLabel: w.variantLabel,
        customerName: w.customerName,
        customerPhone: w.customerPhone,
        purchaseDate: new Date(w.purchaseDate),
        warrantyExpiry: new Date(w.warrantyExpiry),
        status: w.status,
        repairHistory: w.repairHistory as unknown as object,
      },
    });
  }

  const existingOrders = await prisma.order.count();
  if (existingOrders === 0) {
    for (const o of SEED_ORDERS) {
      await prisma.order.create({
        data: {
          id: o.id,
          orderCode: o.orderCode,
          userId: o.userId,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          customerEmail: o.customerEmail,
          shippingAddress: o.shippingAddress,
          branchId: o.branchId,
          deliveryMethod: o.deliveryMethod,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          orderStatus: o.orderStatus,
          subtotal: o.subtotal,
          smemberDiscount: o.smemberDiscount,
          voucherDiscount: o.voucherDiscount,
          tradeInCredit: o.tradeInCredit,
          totalAmount: o.totalAmount,
          voucherCode: o.voucherCode,
          createdAt: new Date(o.createdAt),
          items: {
            create: o.items.map((it) => ({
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
    }
  }

  console.log(
    `✅ Đã nạp thành công ${SEED_PRODUCTS.length} sản phẩm, ${SEED_REVIEWS.length} đánh giá, ${SEED_ORDERS.length} đơn hàng lịch sử!`
  );
}

main()
  .catch((err) => {
    console.error("❌ Lỗi seed PostgreSQL:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
