import crypto from "crypto";
import type { ReviewRecord } from "@/types";
import { getPrismaClient } from "@/lib/prisma";
import { clearAiCache } from "@/lib/ai/cache";
import { ensureMetaInitialized, getMemoryStore, globalMeta, persistMemoryStore } from "./state";

export async function getReviewsByProduct(productId: string): Promise<ReviewRecord[]> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.review.findMany({
        where: { productId },
        orderBy: { createdAt: "desc" },
      });
      return rows.map((r) => ({
        id: r.id,
        productId: r.productId,
        userId: r.userId ?? undefined,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        isVerifiedPurchase: r.isVerifiedPurchase,
        aiSentiment: r.aiSentiment ?? undefined,
        aiSpamScore: r.aiSpamScore ?? undefined,
        aiFlagged: r.aiFlagged,
        aiFlagReason: r.aiFlagReason ?? undefined,
        aspectScores: (r.aspectScores as ReviewRecord["aspectScores"]) ?? undefined,
        createdAt: r.createdAt.toISOString(),
      }));
    } catch {
      // fallback
    }
  }
  return getMemoryStore().reviews.filter((r) => r.productId === productId);
}

export async function getAllReviews(): Promise<ReviewRecord[]> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const rows = await prisma.review.findMany({ orderBy: { createdAt: "desc" } });
      return rows.map((r) => ({
        id: r.id,
        productId: r.productId,
        userId: r.userId ?? undefined,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        isVerifiedPurchase: r.isVerifiedPurchase,
        aiSentiment: r.aiSentiment ?? undefined,
        aiSpamScore: r.aiSpamScore ?? undefined,
        aiFlagged: r.aiFlagged,
        aiFlagReason: r.aiFlagReason ?? undefined,
        aspectScores: (r.aspectScores as ReviewRecord["aspectScores"]) ?? undefined,
        createdAt: r.createdAt.toISOString(),
      }));
    } catch {
      // fallback
    }
  }
  return getMemoryStore().reviews;
}

async function recalculateProductRating(productId: string): Promise<void> {
  const productReviews = await getReviewsByProduct(productId);
  const trusted = productReviews.filter((r) => !r.aiFlagged);
  const ratingCount = trusted.length;
  const ratingAvg =
    ratingCount > 0
      ? Number((trusted.reduce((s, r) => s + r.rating, 0) / ratingCount).toFixed(1))
      : 0;

  const memProd = getMemoryStore().products.find((p) => p.id === productId);
  if (memProd) {
    memProd.ratingAvg = ratingAvg;
    memProd.ratingCount = ratingCount;
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.product.update({
        where: { id: productId },
        data: { ratingAvg, ratingCount },
      });
    } catch {
      // ignore if product not in DB
    }
  }
}

export async function addReviewRecord(review: Omit<ReviewRecord, "id" | "createdAt">): Promise<ReviewRecord> {
  const created: ReviewRecord = {
    ...review,
    id: `rev-${crypto.randomUUID().slice(0, 12)}`,
    createdAt: new Date().toISOString(),
  };
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      await prisma.review.create({
        data: {
          id: created.id,
          productId: created.productId,
          userId: created.userId,
          authorName: created.authorName,
          rating: created.rating,
          comment: created.comment,
          isVerifiedPurchase: created.isVerifiedPurchase,
          aiSentiment: created.aiSentiment,
          aiSpamScore: created.aiSpamScore,
          aiFlagged: created.aiFlagged,
          aiFlagReason: created.aiFlagReason,
          aspectScores: created.aspectScores as unknown as object | undefined,
        },
      });
    } catch {
      // fallback
    }
  }
  getMemoryStore().reviews.unshift(created);
  await recalculateProductRating(created.productId);
  persistMemoryStore();
  void clearAiCache();
  return created;
}

export function getCskhHandledSet(): Set<string> {
  getMemoryStore();
  ensureMetaInitialized();
  return globalMeta.__cpsCskhHandled!;
}

export function markReviewCskhHandled(reviewId: string): boolean {
  const id = reviewId.trim();
  if (!id) return false;
  getCskhHandledSet().add(id);
  persistMemoryStore();
  return true;
}

export function getCskhHandledIds(): string[] {
  return Array.from(getCskhHandledSet());
}

export async function deleteReviewRecord(id: string): Promise<boolean> {
  let deletedInDb = false;
  let affectedProductId: string | undefined;
  let wasTrustedReview = false;

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const existing = await prisma.review.findUnique({ where: { id } });
      if (existing) {
        affectedProductId = existing.productId;
        wasTrustedReview = !existing.aiFlagged;
        await prisma.review.delete({ where: { id } });
        deletedInDb = true;
      }
    } catch {
      // ignore
    }
  }

  const store = getMemoryStore();
  const memTarget = store.reviews.find((r) => r.id === id);
  if (memTarget) {
    if (!affectedProductId) affectedProductId = memTarget.productId;
    if (!memTarget.aiFlagged) wasTrustedReview = true;
  }
  const before = store.reviews.length;
  store.reviews = store.reviews.filter((r) => r.id !== id);
  const deletedInMem = store.reviews.length < before;

  if (affectedProductId && wasTrustedReview && (deletedInDb || deletedInMem)) {
    await recalculateProductRating(affectedProductId);
  }
  if (deletedInDb || deletedInMem) {
    persistMemoryStore();
    void clearAiCache();
  }
  return deletedInDb || deletedInMem;
}
