import crypto from "crypto";
import type { VoucherRecord } from "@/types";
import { getPrismaClient } from "@/lib/prisma";
import { clearAiCache } from "@/lib/ai/cache";
import { getMemoryStore, persistMemoryStore } from "./state";

export async function getAllVouchers(): Promise<VoucherRecord[]> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.voucher.findMany({ orderBy: { code: "asc" } });
      if (rows.length > 0) {
        return rows.map((v) => ({
          id: v.id,
          code: v.code,
          title: v.title,
          discountType: v.discountType,
          discountValue: v.discountValue,
          maxDiscount: v.maxDiscount ?? undefined,
          minOrderAmount: v.minOrderAmount,
          active: v.active,
          expiresAt: v.expiresAt?.toISOString(),
        }));
      }
    } catch {
      // fallback
    }
  }
  return [...getMemoryStore().vouchers];
}

export async function getVouchers(): Promise<VoucherRecord[]> {
  const now = Date.now();
  const isNotExpired = (iso?: string) => !iso || Date.parse(iso) > now;
  const all = await getAllVouchers();
  return all.filter((v) => v.active && isNotExpired(v.expiresAt));
}

export async function addVoucherRecord(input: Omit<VoucherRecord, "id">): Promise<VoucherRecord> {
  const normalizedCode = input.code.toUpperCase().trim();
  const allExisting = await getAllVouchers();
  if (allExisting.some((v) => v.code.toUpperCase() === normalizedCode)) {
    throw new Error("DUPLICATE_VOUCHER");
  }

  const created: VoucherRecord = {
    ...input,
    id: `vch-${crypto.randomUUID().slice(0, 10)}`,
    code: normalizedCode,
  };
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.voucher.create({
        data: {
          id: created.id,
          code: created.code,
          title: created.title,
          discountType: created.discountType,
          discountValue: created.discountValue,
          maxDiscount: created.maxDiscount,
          minOrderAmount: created.minOrderAmount,
          active: created.active,
          expiresAt: created.expiresAt ? new Date(created.expiresAt) : null,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Unique constraint") || msg.includes("P2002")) {
        throw new Error("DUPLICATE_VOUCHER");
      }
      // fallback to memory if DB unreachable
    }
  }
  getMemoryStore().vouchers.unshift(created);
  persistMemoryStore();
  void clearAiCache();
  return created;
}

export async function updateVoucherRecord(
  id: string,
  patch: Partial<Pick<VoucherRecord, "active" | "title" | "discountValue" | "maxDiscount" | "minOrderAmount">>
): Promise<VoucherRecord | null> {
  const store = getMemoryStore();
  const target = store.vouchers.find((v) => v.id === id || v.code.toUpperCase() === id.toUpperCase());
  if (!target) return null;

  if (typeof patch.active === "boolean") target.active = patch.active;
  if (typeof patch.title === "string" && patch.title.trim()) target.title = patch.title.trim();
  if (typeof patch.discountValue === "number" && Number.isFinite(patch.discountValue) && patch.discountValue > 0) {
    target.discountValue = Math.round(patch.discountValue);
  }
  if (typeof patch.maxDiscount === "number" && Number.isFinite(patch.maxDiscount) && patch.maxDiscount > 0) {
    target.maxDiscount = Math.round(patch.maxDiscount);
  }
  if (typeof patch.minOrderAmount === "number" && Number.isFinite(patch.minOrderAmount) && patch.minOrderAmount >= 0) {
    target.minOrderAmount = Math.round(patch.minOrderAmount);
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.voucher.update({
        where: { id: target.id },
        data: {
          active: target.active,
          title: target.title,
          discountValue: target.discountValue,
          maxDiscount: target.maxDiscount ?? null,
          minOrderAmount: target.minOrderAmount,
        },
      });
    } catch {
      // fallback
    }
  }
  persistMemoryStore();
  void clearAiCache();
  return target;
}

export async function deleteVoucherRecord(id: string): Promise<boolean> {
  const store = getMemoryStore();
  let deletedDb = false;
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.voucher.delete({ where: { id } });
      deletedDb = true;
    } catch {
      // ignore
    }
  }
  const before = store.vouchers.length;
  store.vouchers = store.vouchers.filter(
    (v) => v.id !== id && v.code.toUpperCase() !== id.toUpperCase()
  );
  const removed = deletedDb || store.vouchers.length < before;
  if (removed) {
    persistMemoryStore();
    void clearAiCache();
  }
  return removed;
}
