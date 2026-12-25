import fs from "fs";
import path from "path";
import type {
  BranchRecord,
  BrandRecord,
  CategoryRecord,
  NewsletterSubscriberRecord,
  OrderRecord,
  ProductRecord,
  ReviewRecord,
  TradeInEstimateRecord,
  UserRecord,
  VoucherRecord,
  WarrantyRecord,
} from "@/types";
import { SEED_BRANDS, SEED_CATEGORIES, SEED_PRODUCTS } from "@/data/seed-catalog";
import {
  SEED_BRANCHES,
  SEED_REVIEWS,
  SEED_USERS,
  SEED_VOUCHERS,
  SEED_WARRANTIES,
} from "@/data/seed-extras";
import { getPrismaClient, hasDatabaseUrl } from "@/lib/prisma";

export interface MemoryStoreState {
  categories: CategoryRecord[];
  brands: BrandRecord[];
  products: ProductRecord[];
  branches: BranchRecord[];
  vouchers: VoucherRecord[];
  users: UserRecord[];
  orders: OrderRecord[];
  reviews: ReviewRecord[];
  warranties: WarrantyRecord[];
  tradeIns: TradeInEstimateRecord[];
  newsletterSubscribers: NewsletterSubscriberRecord[];
}

interface PersistedSnapshot {
  version: number;
  updatedAt: string;
  state: MemoryStoreState;
  meta: {
    cskhHandledIds: string[];
    creditedOrderIds: string[];
    restoredCancelledOrderIds: string[];
    redeemedTradeIns: [string, string][];
  };
}

const STORE_SCHEMA_VERSION = 4;
const STORE_DIR = path.join(process.cwd(), ".data");
const STORE_FILE = path.join(STORE_DIR, "store.json");

const globalStore = globalThis as unknown as {
  __cellphonesMemoryStore?: MemoryStoreState;
  __cellphonesStoreMtimeMs?: number;
};

export const globalMeta = globalThis as unknown as {
  __cpsCskhHandled?: Set<string>;
  __cpsRedeemedTradeIns?: Map<string, string>;
  __cpsCreditedOrders?: Set<string>;
  __cpsRestoredCancelledOrders?: Set<string>;
};

export function ensureMetaInitialized() {
  if (!globalMeta.__cpsCskhHandled) globalMeta.__cpsCskhHandled = new Set<string>();
  if (!globalMeta.__cpsRedeemedTradeIns) globalMeta.__cpsRedeemedTradeIns = new Map<string, string>();
  if (!globalMeta.__cpsCreditedOrders) globalMeta.__cpsCreditedOrders = new Set<string>();
  if (!globalMeta.__cpsRestoredCancelledOrders) {
    globalMeta.__cpsRestoredCancelledOrders = new Set<string>();
  }
}

function normalizeSeedProductsAndRatings(
  products: ProductRecord[],
  reviews: ReviewRecord[]
): ProductRecord[] {
  const reviewsByProd = new Map<string, ReviewRecord[]>();
  for (const r of reviews) {
    if (r.aiFlagged) continue;
    const list = reviewsByProd.get(r.productId) || [];
    list.push(r);
    reviewsByProd.set(r.productId, list);
  }

  return products.map((p) => {
    const trusted = reviewsByProd.get(p.id) || [];
    const ratingCount = trusted.length;
    const ratingAvg =
      ratingCount > 0
        ? Number((trusted.reduce((s, r) => s + r.rating, 0) / ratingCount).toFixed(1))
        : p.ratingAvg;

    // Đồng bộ basePrice = min(variant.price) và flashSalePrice < basePrice khi Flash Sale
    const variantPrices = p.variants.map((v) => v.price).filter((n) => n > 0);
    const minVariantPrice = variantPrices.length > 0 ? Math.min(...variantPrices) : p.basePrice;
    const basePrice = Math.min(p.basePrice, minVariantPrice);
    const originalPrice = Math.max(p.originalPrice, basePrice);
    let flashSalePrice = p.flashSalePrice;
    if (p.isFlashSale) {
      if (!flashSalePrice || flashSalePrice >= basePrice) {
        flashSalePrice = Math.max(50_000, Math.round((basePrice * 0.94) / 10_000) * 10_000);
      }
    }

    // Bổ sung highlights từ specs thật cho các SKU chỉ có 1 dòng để khung "Tính năng nổi bật" luôn đầy đủ
    const highlights = [...p.highlights];
    if (highlights.length < 3) {
      const specEntries = Object.entries(p.specs || {});
      for (const [k, v] of specEntries) {
        if (highlights.length >= 4) break;
        const line = `${k}: ${v}`;
        if (!highlights.some((h) => h.toLowerCase().includes(v.toLowerCase().slice(0, 12)))) {
          highlights.push(line);
        }
      }
      if (highlights.length < 3 && p.shortDescription) {
        highlights.push(p.shortDescription);
      }
    }

    return {
      ...p,
      basePrice,
      originalPrice,
      flashSalePrice,
      ratingAvg,
      ratingCount,
      highlights,
    };
  });
}

function buildInitialSeedState(): MemoryStoreState {
  const reviews = structuredClone(SEED_REVIEWS);
  const products = normalizeSeedProductsAndRatings(structuredClone(SEED_PRODUCTS), reviews);
  return {
    categories: structuredClone(SEED_CATEGORIES),
    brands: structuredClone(SEED_BRANDS),
    products,
    branches: structuredClone(SEED_BRANCHES),
    vouchers: structuredClone(SEED_VOUCHERS),
    users: structuredClone(SEED_USERS),
    orders: [],
    reviews,
    warranties: structuredClone(SEED_WARRANTIES),
    tradeIns: [],
    newsletterSubscribers: [],
  };
}

export function persistMemoryStore(): void {
  if (!globalStore.__cellphonesMemoryStore) return;
  ensureMetaInitialized();
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    const snapshot: PersistedSnapshot = {
      version: STORE_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      state: globalStore.__cellphonesMemoryStore,
      meta: {
        cskhHandledIds: Array.from(globalMeta.__cpsCskhHandled!),
        creditedOrderIds: Array.from(globalMeta.__cpsCreditedOrders!),
        restoredCancelledOrderIds: Array.from(globalMeta.__cpsRestoredCancelledOrders!),
        redeemedTradeIns: Array.from(globalMeta.__cpsRedeemedTradeIns!.entries()),
      },
    };
    const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(snapshot), "utf8");
    fs.renameSync(tmpFile, STORE_FILE);
    try {
      globalStore.__cellphonesStoreMtimeMs = fs.statSync(STORE_FILE).mtimeMs;
    } catch {
      // ignore stat failure
    }
  } catch {
    // Ignore disk write failure on read-only environments
  }
}

function loadPersistedSnapshot(): MemoryStoreState | null {
  try {
    if (!fs.existsSync(STORE_FILE)) return null;
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedSnapshot>;
    if (
      parsed.version !== STORE_SCHEMA_VERSION ||
      !parsed.state ||
      !Array.isArray(parsed.state.products) ||
      !Array.isArray(parsed.state.orders) ||
      !Array.isArray(parsed.state.users)
    ) {
      return null;
    }
    ensureMetaInitialized();
    if (parsed.meta) {
      globalMeta.__cpsCskhHandled = new Set(parsed.meta.cskhHandledIds || []);
      globalMeta.__cpsCreditedOrders = new Set(parsed.meta.creditedOrderIds || []);
      globalMeta.__cpsRestoredCancelledOrders = new Set(
        parsed.meta.restoredCancelledOrderIds || []
      );
      globalMeta.__cpsRedeemedTradeIns = new Map(parsed.meta.redeemedTradeIns || []);
    }
    return {
      ...parsed.state,
      newsletterSubscribers: Array.isArray(parsed.state.newsletterSubscribers)
        ? parsed.state.newsletterSubscribers
        : [],
    };
  } catch {
    return null;
  }
}

export function getMemoryStore(): MemoryStoreState {
  let diskMtimeMs: number | undefined;
  try {
    if (fs.existsSync(STORE_FILE)) {
      diskMtimeMs = fs.statSync(STORE_FILE).mtimeMs;
    }
  } catch {
    // ignore stat failure
  }

  const diskIsNewer =
    diskMtimeMs !== undefined &&
    globalStore.__cellphonesStoreMtimeMs !== undefined &&
    diskMtimeMs > globalStore.__cellphonesStoreMtimeMs;

  if (!globalStore.__cellphonesMemoryStore || diskIsNewer) {
    ensureMetaInitialized();
    const loaded = loadPersistedSnapshot();
    if (loaded) {
      globalStore.__cellphonesMemoryStore = loaded;
      globalStore.__cellphonesStoreMtimeMs = diskMtimeMs;
    } else if (!globalStore.__cellphonesMemoryStore) {
      globalStore.__cellphonesMemoryStore = buildInitialSeedState();
      persistMemoryStore();
    }
  }
  return globalStore.__cellphonesMemoryStore;
}

export async function getDataMode(): Promise<"postgresql" | "local-seed"> {
  if (!hasDatabaseUrl()) return "local-seed";
  const prisma = getPrismaClient();
  if (!prisma) return "local-seed";
  try {
    await prisma.$runCommandRaw({ ping: 1 });
    return "postgresql";
  } catch {
    return "local-seed";
  }
}
