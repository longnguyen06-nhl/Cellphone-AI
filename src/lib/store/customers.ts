import crypto from "crypto";
import type {
  NewsletterSubscriberRecord,
  SmemberTier,
  TradeInEstimateRecord,
  UserRecord,
  WarrantyRecord,
} from "@/types";
import { getPrismaClient } from "@/lib/prisma";
import { ensureMetaInitialized, getMemoryStore, globalMeta, persistMemoryStore } from "./state";

export async function findWarranty(query: string): Promise<WarrantyRecord[]> {
  const q = query.trim().toLowerCase();
  if (!q) return getMemoryStore().warranties;

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.warrantyRecord.findMany({
        where: {
          OR: [
            { imei: { contains: q, mode: "insensitive" } },
            { customerPhone: { contains: q, mode: "insensitive" } },
            { serialNumber: { contains: q, mode: "insensitive" } },
          ],
        },
      });
      if (rows.length > 0) {
        return rows.map((w) => ({
          id: w.id,
          imei: w.imei,
          serialNumber: w.serialNumber ?? undefined,
          productName: w.productName,
          variantLabel: w.variantLabel,
          customerName: w.customerName,
          customerPhone: w.customerPhone,
          purchaseDate: w.purchaseDate.toISOString(),
          warrantyExpiry: w.warrantyExpiry.toISOString(),
          status: w.status,
          repairHistory: (w.repairHistory as WarrantyRecord["repairHistory"]) ?? [],
        }));
      }
    } catch {
      // fallback
    }
  }

  return getMemoryStore().warranties.filter(
    (w) =>
      w.imei.toLowerCase().includes(q) ||
      w.customerPhone.toLowerCase().includes(q) ||
      (w.serialNumber?.toLowerCase().includes(q) ?? false)
  );
}

export async function saveTradeInEstimate(est: TradeInEstimateRecord): Promise<TradeInEstimateRecord> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.tradeInEstimate.create({
        data: {
          id: est.id,
          userId: est.userId,
          deviceName: est.deviceName,
          storage: est.storage,
          batteryHealth: est.batteryHealth,
          conditionInput: est.conditionInput,
          aiGrade: est.aiGrade,
          aiDamageReport: est.aiDamageReport as unknown as object,
          estimatedValue: est.estimatedValue,
          bonusSubsidy: est.bonusSubsidy,
          targetProductId: est.targetProductId,
        },
      });
    } catch {
      // fallback
    }
  }
  getMemoryStore().tradeIns.unshift(est);
  persistMemoryStore();
  return est;
}

function getRedeemedTradeInMap(): Map<string, string> {
  getMemoryStore();
  ensureMetaInitialized();
  return globalMeta.__cpsRedeemedTradeIns!;
}

export async function getTradeInEstimateById(id: string): Promise<TradeInEstimateRecord | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  const redeemedMap = getRedeemedTradeInMap();
  const mem = getMemoryStore().tradeIns.find((t) => t.id === cleanId);
  if (mem) {
    if (!mem.redeemedOrderId && redeemedMap.has(cleanId)) {
      mem.redeemedOrderId = redeemedMap.get(cleanId);
    }
    return mem;
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const row = await prisma.tradeInEstimate.findUnique({ where: { id: cleanId } });
      if (row) {
        const reportObj = (row.aiDamageReport || {}) as TradeInEstimateRecord["aiDamageReport"] & {
          redeemedOrderId?: string;
        };
        const redeemedOrderId = reportObj.redeemedOrderId || redeemedMap.get(row.id);
        return {
          id: row.id,
          userId: row.userId ?? undefined,
          deviceName: row.deviceName,
          storage: row.storage,
          batteryHealth: row.batteryHealth,
          conditionInput: row.conditionInput,
          aiGrade: row.aiGrade,
          aiDamageReport: reportObj,
          estimatedValue: row.estimatedValue,
          bonusSubsidy: row.bonusSubsidy,
          targetProductId: row.targetProductId ?? undefined,
          redeemedOrderId,
          aiMode: "gemini-text",
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch {
      // fallback
    }
  }
  return null;
}

export async function markTradeInEstimateRedeemed(estimateId: string, orderId: string): Promise<void> {
  getRedeemedTradeInMap().set(estimateId, orderId);
  const mem = getMemoryStore().tradeIns.find((t) => t.id === estimateId);
  if (mem) {
    mem.redeemedOrderId = orderId;
  }
  persistMemoryStore();
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const row = await prisma.tradeInEstimate.findUnique({ where: { id: estimateId } });
      if (row) {
        const report = (row.aiDamageReport || {}) as Record<string, unknown>;
        await prisma.tradeInEstimate.update({
          where: { id: estimateId },
          data: { aiDamageReport: { ...report, redeemedOrderId: orderId } as object },
        });
      }
    } catch {
      // ignore if DB not connected
    }
  }
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const u = await prisma.user.findUnique({ where: { email: normalized } });
      if (u) {
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          phone: u.phone ?? undefined,
          passwordHash: u.passwordHash,
          role: u.role,
          smemberTier: u.smemberTier as SmemberTier,
          smemberPoints: u.smemberPoints,
          totalSpent: u.totalSpent,
          createdAt: u.createdAt.toISOString(),
        };
      }
    } catch {
      // fallback
    }
  }
  return getMemoryStore().users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findUserByPhone(phone: string): Promise<UserRecord | null> {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 7) return null;
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const u = await prisma.user.findFirst({ where: { phone: digits } });
      if (u) {
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          phone: u.phone ?? undefined,
          passwordHash: u.passwordHash,
          role: u.role,
          smemberTier: u.smemberTier as SmemberTier,
          smemberPoints: u.smemberPoints,
          totalSpent: u.totalSpent,
          createdAt: u.createdAt.toISOString(),
        };
      }
    } catch {
      // fallback
    }
  }
  return (
    getMemoryStore().users.find((u) => (u.phone || "").replace(/[^\d]/g, "") === digits) ?? null
  );
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const u = await prisma.user.findUnique({ where: { id } });
      if (u) {
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          phone: u.phone ?? undefined,
          passwordHash: u.passwordHash,
          role: u.role,
          smemberTier: u.smemberTier as SmemberTier,
          smemberPoints: u.smemberPoints,
          totalSpent: u.totalSpent,
          createdAt: u.createdAt.toISOString(),
        };
      }
    } catch {
      // fallback
    }
  }
  return getMemoryStore().users.find((u) => u.id === id) ?? null;
}

export async function createUserRecord(input: {
  email: string;
  name: string;
  phone?: string;
  dob?: string;
  isStudent?: boolean;
  isBusiness?: boolean;
  passwordHash: string;
}): Promise<UserRecord> {
  const created: UserRecord = {
    id: `user-${crypto.randomUUID().slice(0, 12)}`,
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    phone: input.phone?.trim(),
    dob: input.dob?.trim() || undefined,
    isStudent: Boolean(input.isStudent),
    isBusiness: Boolean(input.isBusiness),
    passwordHash: input.passwordHash,
    role: "CUSTOMER",
    smemberTier: "S_NEW",
    smemberPoints: 200,
    totalSpent: 0,
    createdAt: new Date().toISOString(),
  };

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.user.create({
        data: {
          id: created.id,
          email: created.email,
          name: created.name,
          phone: created.phone,
          passwordHash: created.passwordHash,
          role: "CUSTOMER",
          smemberTier: "S_NEW",
          smemberPoints: 200,
          totalSpent: 0,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Unique constraint") || msg.includes("P2002")) {
        throw new Error("DUPLICATE_EMAIL");
      }
      // fallback if DB unreachable
    }
  }
  getMemoryStore().users.push(created);
  persistMemoryStore();
  return created;
}

export async function addNewsletterSubscriber(
  email: string,
  phone?: string
): Promise<{ subscriber: NewsletterSubscriberRecord; alreadySubscribed: boolean }> {
  const store = getMemoryStore();
  const normalized = email.trim().toLowerCase();
  const existing = store.newsletterSubscribers.find((s) => s.email === normalized);
  if (existing) {
    if (phone?.trim() && !existing.phone) {
      existing.phone = phone.trim();
      persistMemoryStore();
    }
    return { subscriber: existing, alreadySubscribed: true };
  }
  const created: NewsletterSubscriberRecord = {
    id: `sub-${crypto.randomUUID().slice(0, 10)}`,
    email: normalized,
    phone: phone?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };
  store.newsletterSubscribers.unshift(created);
  persistMemoryStore();
  return { subscriber: created, alreadySubscribed: false };
}

export async function getNewsletterSubscribers(): Promise<NewsletterSubscriberRecord[]> {
  return [...getMemoryStore().newsletterSubscribers];
}
