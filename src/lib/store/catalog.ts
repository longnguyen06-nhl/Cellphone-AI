import crypto from "crypto";
import type { BranchRecord, BrandRecord, CategoryRecord, ProductRecord } from "@/types";
import { getPrismaClient } from "@/lib/prisma";
import { slugifyVietnamese } from "@/lib/format";
import { clearAiCache } from "@/lib/ai/cache";
import { getMemoryStore, persistMemoryStore } from "./state";

export async function getCategories(): Promise<CategoryRecord[]> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
      if (rows.length > 0) return rows;
    } catch {
      // fallback to local seed
    }
  }
  return getMemoryStore().categories;
}

export async function getBrands(): Promise<BrandRecord[]> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.brand.findMany({ orderBy: { name: "asc" } });
      if (rows.length > 0) return rows;
    } catch {
      // fallback
    }
  }
  return getMemoryStore().brands;
}

export async function getBranches(): Promise<BranchRecord[]> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.branch.findMany();
      if (rows.length > 0) {
        return rows.map((b) => ({
          ...b,
          city: b.city as BranchRecord["city"],
        }));
      }
    } catch {
      // fallback
    }
  }
  return getMemoryStore().branches;
}

export async function getProducts(filters?: {
  category?: string;
  brand?: string;
  need?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  flashSaleOnly?: boolean;
  sort?: "popular" | "price-asc" | "price-desc" | "rating";
}): Promise<ProductRecord[]> {
  let list: ProductRecord[] = [];
  const prisma = getPrismaClient();

  if (prisma) {
    try {
      const rows = await prisma.product.findMany({
        include: {
          brand: true,
          category: true,
          variants: { include: { inventories: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      if (rows.length > 0) {
        list = rows.map((r) => ({
          id: r.id,
          slug: r.slug,
          name: r.name,
          brandId: r.brandId,
          brandSlug: r.brand.slug,
          brandName: r.brand.name,
          categoryId: r.categoryId,
          categorySlug: r.category.slug,
          categoryName: r.category.name,
          shortDescription: r.shortDescription,
          description: r.description,
          thumbnail: r.thumbnail,
          gallery: (r.gallery as string[]) ?? [r.thumbnail],
          specs: (r.specs as Record<string, string>) ?? {},
          highlights: (r.highlights as string[]) ?? [],
          needTags: r.needTags,
          basePrice: r.basePrice,
          originalPrice: r.originalPrice,
          isFlashSale: r.isFlashSale,
          flashSalePrice: r.flashSalePrice ?? undefined,
          flashSaleQuota: r.flashSaleQuota,
          flashSaleSold: r.flashSaleSold,
          isFeatured: r.isFeatured,
          ratingAvg: r.ratingAvg,
          ratingCount: r.ratingCount,
          compatibilityProfile: ((r.compatibilityProfile as unknown) as ProductRecord["compatibilityProfile"]) ?? {
            ecosystem: "universal",
            port: "usb-c",
            deviceClass: "phone",
          },
          variants: r.variants.map((v) => ({
            id: v.id,
            productId: v.productId,
            sku: v.sku,
            storage: v.storage,
            colorName: v.colorName,
            colorHex: v.colorHex,
            imageUrl: v.imageUrl,
            price: v.price,
            originalPrice: v.originalPrice,
            stockTotal: v.stockTotal,
            branchStock: Object.fromEntries(v.inventories.map((inv) => [inv.branchId, inv.quantity])),
          })),
          createdAt: r.createdAt.toISOString(),
        }));
      }
    } catch {
      // fallback
    }
  }

  if (list.length === 0) {
    list = [...getMemoryStore().products];
  }

  if (filters?.category && filters.category !== "all") {
    list = list.filter((p) => p.categorySlug === filters.category);
  }
  if (filters?.brand && filters.brand !== "all") {
    const brandFilter = filters.brand.toLowerCase();
    list = list.filter((p) => p.brandSlug === brandFilter || p.brandName.toLowerCase() === brandFilter);
  }
  if (filters?.need) {
    const target = filters.need.toLowerCase();
    list = list.filter(
      (p) =>
        p.needTags.some((t) => t.toLowerCase().includes(target)) ||
        p.shortDescription.toLowerCase().includes(target)
    );
  }
  if (filters?.flashSaleOnly) {
    list = list.filter((p) => p.isFlashSale);
  }
  if (filters?.minPrice !== undefined) {
    list = list.filter((p) => (p.isFlashSale && p.flashSalePrice ? Math.min(p.flashSalePrice, p.basePrice) : p.basePrice) >= filters.minPrice!);
  }
  if (filters?.maxPrice !== undefined) {
    list = list.filter((p) => (p.isFlashSale && p.flashSalePrice ? Math.min(p.flashSalePrice, p.basePrice) : p.basePrice) <= filters.maxPrice!);
  }
  if (filters?.q) {
    const q = filters.q.toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.needTags.some((t) => String(t ?? "").toLowerCase().includes(q)) ||
        Object.values(p.specs).some((s) => String(s ?? "").toLowerCase().includes(q))
    );
  }

  const effPrice = (p: ProductRecord) =>
    p.isFlashSale && p.flashSalePrice ? Math.min(p.flashSalePrice, p.basePrice) : p.basePrice;

  switch (filters?.sort) {
    case "price-asc":
      list.sort((a, b) => effPrice(a) - effPrice(b));
      break;
    case "price-desc":
      list.sort((a, b) => effPrice(b) - effPrice(a));
      break;
    case "rating":
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
      break;
    default:
      list.sort((a, b) => {
        // Ưu tiên sản phẩm Admin mới xuất bản lên đầu kệ
        const aNew = a.id.startsWith("prod-new-") ? 1 : 0;
        const bNew = b.id.startsWith("prod-new-") ? 1 : 0;
        if (aNew !== bNew) return bNew - aNew;
        return Number(b.isFeatured) - Number(a.isFeatured) || b.ratingCount - a.ratingCount;
      });
  }

  return list;
}

export async function getProductBySlug(slug: string): Promise<ProductRecord | null> {
  const products = await getProducts();
  return products.find((p) => p.slug === slug || p.id === slug) ?? null;
}

export async function createProductRecord(input: {
  name: string;
  brandSlug: string;
  categorySlug: string;
  shortDescription: string;
  description: string;
  basePrice: number;
  originalPrice: number;
  thumbnail?: string;
  specs: Record<string, string>;
  highlights: string[];
  needTags: string[];
  storage?: string;
  colorName?: string;
  stockTotal?: number;
  isFlashSale?: boolean;
  flashSalePrice?: number;
}): Promise<ProductRecord> {
  const store = getMemoryStore();
  const brand =
    store.brands.find((b) => b.slug === input.brandSlug.toLowerCase() || b.name.toLowerCase() === input.brandSlug.toLowerCase()) ??
    store.brands[0];
  const category =
    store.categories.find((c) => c.slug === input.categorySlug.toLowerCase()) ?? store.categories[0];

  const uid = crypto.randomUUID().slice(0, 10);
  const baseSlug = slugifyVietnamese(input.name) || `san-pham-${uid}`;
  const slug = store.products.some((p) => p.slug === baseSlug) ? `${baseSlug}-${uid.slice(0, 4)}` : baseSlug;
  const id = `prod-new-${uid}`;
  const nameLower = input.name.toLowerCase();
  const thumb =
    input.thumbnail ||
    (category.slug === "laptop"
      ? /gaming|rtx|rog|loq|legion|tuf/.test(nameLower)
        ? "/images/prod-gaming-laptop.jpg"
        : "/images/prod-macbook.jpg"
      : category.slug === "may-tinh-bang"
      ? "/images/prod-tablet.jpg"
      : category.slug === "dong-ho"
      ? "/images/prod-watch.jpg"
      : category.slug === "am-thanh"
      ? /chụp tai|headphone|wh-1000|loa|jbl/.test(nameLower)
        ? "/images/prod-headphone.jpg"
        : "/images/prod-earbuds.jpg"
      : category.slug === "phu-kien"
      ? "/images/prod-accessories.jpg"
      : /fold|flip|gập/.test(nameLower)
      ? "/images/prod-fold.jpg"
      : brand.slug === "samsung"
      ? "/images/prod-samsung-ultra.jpg"
      : brand.slug === "xiaomi" || brand.slug === "oppo"
      ? "/images/prod-xiaomi-pro.jpg"
      : "/images/prod-iphone-black.jpg");

  const stockTotal = Math.max(0, Math.round(input.stockTotal ?? 20));
  const safeBase = Math.max(10_000, Math.round(input.basePrice));
  const safeOriginal =
    Number.isFinite(input.originalPrice) && input.originalPrice >= safeBase
      ? Math.round(input.originalPrice)
      : safeBase;

  const variant = {
    id: `${id}-v1`,
    productId: id,
    sku: `${slug.slice(0, 6).toUpperCase()}-${uid.slice(0, 4).toUpperCase()}`,
    storage: input.storage || (category.slug === "laptop" ? "16GB / 512GB" : "256GB"),
    colorName: input.colorName || "Đen Titan",
    colorHex: "#18181b",
    imageUrl: thumb,
    price: safeBase,
    originalPrice: safeOriginal,
    stockTotal,
    branchStock: {
      "br-hn-1": Math.ceil(stockTotal * 0.35),
      "br-hn-2": Math.floor(stockTotal * 0.15),
      "br-hcm-1": Math.ceil(stockTotal * 0.3),
      "br-hcm-2": Math.floor(stockTotal * 0.1),
      "br-dn-1": Math.max(stockTotal > 0 ? 1 : 0, Math.floor(stockTotal * 0.1)),
    },
  };

  const deviceClass =
    category.slug === "laptop"
      ? "laptop"
      : category.slug === "may-tinh-bang"
      ? "tablet"
      : category.slug === "am-thanh"
      ? "audio"
      : category.slug === "dong-ho"
      ? "watch"
      : category.slug === "phu-kien"
      ? "accessory"
      : "phone";

  const ecosystem =
    brand.slug === "apple"
      ? "apple"
      : brand.slug === "samsung"
      ? "samsung"
      : brand.slug === "xiaomi" || brand.slug === "oppo"
      ? "android"
      : category.slug === "laptop"
      ? "windows"
      : "universal";

  const created: ProductRecord = {
    id,
    slug,
    name: input.name,
    brandId: brand.id,
    brandSlug: brand.slug,
    brandName: brand.name,
    categoryId: category.id,
    categorySlug: category.slug,
    categoryName: category.name,
    shortDescription: input.shortDescription,
    description: input.description,
    thumbnail: thumb,
    gallery: [thumb],
    specs: input.specs,
    highlights: input.highlights,
    needTags: input.needTags,
    basePrice: safeBase,
    originalPrice: safeOriginal,
    isFlashSale: Boolean(input.isFlashSale),
    flashSalePrice: input.flashSalePrice,
    flashSaleQuota: input.isFlashSale ? 20 : 0,
    flashSaleSold: 0,
    isFeatured: true,
    ratingAvg: 0,
    ratingCount: 0,
    compatibilityProfile: {
      ecosystem,
      port: "usb-c",
      maxWattage: category.slug === "laptop" ? 65 : 45,
      magSafe: brand.slug === "apple" && deviceClass === "phone",
      deviceClass,
      accessoryFor:
        deviceClass === "accessory"
          ? ["phone", "tablet", "laptop"]
          : deviceClass === "audio"
          ? ["phone", "tablet", "laptop"]
          : deviceClass === "watch"
          ? ["phone"]
          : undefined,
    },
    variants: [variant],
    createdAt: new Date().toISOString(),
  };

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.product.create({
        data: {
          id: created.id,
          slug: created.slug,
          name: created.name,
          brandId: created.brandId,
          categoryId: created.categoryId,
          shortDescription: created.shortDescription,
          description: created.description,
          thumbnail: created.thumbnail,
          gallery: created.gallery,
          specs: created.specs,
          highlights: created.highlights,
          needTags: created.needTags,
          basePrice: created.basePrice,
          originalPrice: created.originalPrice,
          isFlashSale: created.isFlashSale,
          flashSalePrice: created.flashSalePrice,
          flashSaleQuota: created.flashSaleQuota,
          flashSaleSold: created.flashSaleSold,
          isFeatured: true,
          ratingAvg: 0,
          ratingCount: 0,
          compatibilityProfile: created.compatibilityProfile as unknown as object,
          variants: {
            create: {
              id: variant.id,
              sku: variant.sku,
              storage: variant.storage,
              colorName: variant.colorName,
              colorHex: variant.colorHex,
              imageUrl: variant.imageUrl,
              price: variant.price,
              originalPrice: variant.originalPrice,
              stockTotal: variant.stockTotal,
              inventories: {
                create: Object.entries(variant.branchStock).map(([branchId, quantity]) => ({
                  id: `${branchId}::${variant.id}`,
                  branchId,
                  quantity,
                })),
              },
            },
          },
        },
      });
    } catch {
      // continue updating memory store
    }
  }

  store.products.unshift(created);
  persistMemoryStore();
  void clearAiCache();
  return created;
}

export interface UpdateProductPatch {
  name?: string;
  basePrice?: number;
  originalPrice?: number;
  isFlashSale?: boolean;
  flashSalePrice?: number | null;
  flashSaleQuota?: number;
  stockTotal?: number;
  branchStock?: Record<string, number>;
  shortDescription?: string;
  description?: string;
  highlights?: string[];
  needTags?: string[];
  specs?: Record<string, string>;
}

export async function updateProductRecord(
  idOrSlug: string,
  patch: UpdateProductPatch
): Promise<ProductRecord | null> {
  const store = getMemoryStore();
  const target = store.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
  if (!target) return null;

  if (typeof patch.name === "string" && patch.name.trim().length >= 2) {
    target.name = patch.name.trim();
  }
  if (typeof patch.shortDescription === "string") {
    target.shortDescription = patch.shortDescription.trim();
  }
  if (typeof patch.description === "string") {
    target.description = patch.description.trim();
  }
  if (Array.isArray(patch.highlights) && patch.highlights.length > 0) {
    target.highlights = patch.highlights.map((h) => String(h).trim()).filter(Boolean);
  }
  if (Array.isArray(patch.needTags)) {
    target.needTags = patch.needTags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (patch.specs && typeof patch.specs === "object") {
    target.specs = patch.specs;
  }

  const prevBase = target.basePrice;
  if (typeof patch.basePrice === "number" && Number.isFinite(patch.basePrice) && patch.basePrice > 0) {
    target.basePrice = Math.round(patch.basePrice);
  }
  if (
    typeof patch.originalPrice === "number" &&
    Number.isFinite(patch.originalPrice) &&
    patch.originalPrice > 0
  ) {
    target.originalPrice = Math.max(target.basePrice, Math.round(patch.originalPrice));
  } else if (target.originalPrice < target.basePrice) {
    target.originalPrice = target.basePrice;
  }

  if (typeof patch.isFlashSale === "boolean") {
    target.isFlashSale = patch.isFlashSale;
    if (!patch.isFlashSale) {
      target.flashSalePrice = undefined;
    }
  }
  if (patch.flashSalePrice === null) {
    target.flashSalePrice = undefined;
    target.isFlashSale = false;
  } else if (
    typeof patch.flashSalePrice === "number" &&
    Number.isFinite(patch.flashSalePrice) &&
    patch.flashSalePrice > 0
  ) {
    target.flashSalePrice = Math.round(patch.flashSalePrice);
    target.isFlashSale = true;
  }
  if (
    typeof patch.flashSaleQuota === "number" &&
    Number.isFinite(patch.flashSaleQuota) &&
    patch.flashSaleQuota >= 0
  ) {
    target.flashSaleQuota = Math.round(patch.flashSaleQuota);
  }

  // Đồng bộ giá & tồn kho cho các biến thể
  const priceDelta = target.basePrice - prevBase;
  if (priceDelta !== 0 && target.variants.length > 0) {
    for (const v of target.variants) {
      v.price = Math.max(50_000, v.price + priceDelta);
      v.originalPrice = Math.max(v.price, target.originalPrice);
    }
  }

  if (patch.branchStock && typeof patch.branchStock === "object" && target.variants[0]) {
    const v0 = target.variants[0];
    const cleanBranchStock: Record<string, number> = {};
    let sum = 0;
    for (const br of store.branches) {
      const rawQty = patch.branchStock[br.id];
      const qty =
        typeof rawQty === "number" && Number.isFinite(rawQty)
          ? Math.max(0, Math.round(rawQty))
          : v0.branchStock[br.id] ?? 0;
      cleanBranchStock[br.id] = qty;
      sum += qty;
    }
    v0.branchStock = cleanBranchStock;
    v0.stockTotal = sum;
  } else if (
    typeof patch.stockTotal === "number" &&
    Number.isFinite(patch.stockTotal) &&
    patch.stockTotal >= 0 &&
    target.variants[0]
  ) {
    const v0 = target.variants[0];
    const desired = Math.round(patch.stockTotal);
    v0.stockTotal = desired;
    const branchIds = store.branches.map((b) => b.id);
    if (branchIds.length > 0) {
      const perBranch = Math.floor(desired / branchIds.length);
      let rem = desired - perBranch * branchIds.length;
      const nextMap: Record<string, number> = {};
      for (const bid of branchIds) {
        nextMap[bid] = perBranch + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;
      }
      v0.branchStock = nextMap;
    }
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.product.update({
        where: { id: target.id },
        data: {
          name: target.name,
          shortDescription: target.shortDescription,
          description: target.description,
          highlights: target.highlights,
          needTags: target.needTags,
          specs: target.specs,
          basePrice: target.basePrice,
          originalPrice: target.originalPrice,
          isFlashSale: target.isFlashSale,
          flashSalePrice: target.flashSalePrice ?? null,
          flashSaleQuota: target.flashSaleQuota,
        },
      });
      for (const v of target.variants) {
        await prisma.productVariant.update({
          where: { id: v.id },
          data: {
            price: v.price,
            originalPrice: v.originalPrice,
            stockTotal: v.stockTotal,
          },
        });
      }
    } catch {
      // continue with local persistent store
    }
  }

  persistMemoryStore();
  void clearAiCache();
  return target;
}

export async function deleteProductRecord(id: string): Promise<boolean> {
  const store = getMemoryStore();
  let deletedInDb = false;
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.product.delete({ where: { id } });
      deletedInDb = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("P2003") || msg.includes("Foreign key")) {
        throw new Error("ORDER_REFERENCE");
      }
      // ignore P2025 not found in DB
    }
  }
  const before = store.products.length;
  store.products = store.products.filter((p) => p.id !== id);
  const removed = deletedInDb || store.products.length < before;
  if (removed) {
    persistMemoryStore();
    void clearAiCache();
  }
  return removed;
}
