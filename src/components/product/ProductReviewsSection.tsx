"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Loader2,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import type {
  ProductRecord,
  PublicUser,
  ReviewIntelligenceResult,
  ReviewRecord,
} from "@/types";

function redactSpamPreview(text: string): string {
  return text
    .replace(/(?:\+?84|0)[\d.\-\s_()oO]{8,15}[\doO]/g, (m) => {
      const digits = m.replace(/[oO]/g, "0").replace(/\D/g, "");
      return digits.length >= 9 && digits.length <= 12 ? "[SĐT đã ẩn]" : m;
    })
    .replace(
      /https?:\/\/\S+|www\.\S+|zalo\.me\/\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|vn|net|org|io|ly|gl|me|xyz|vip|top|shop|biz|info|cc|co|club|online|store)(?:\/\S*)?/gi,
      "[Link đã ẩn]"
    )
    .replace(/@[a-z0-9_]{3,}/gi, "[Tài khoản đã ẩn]");
}

interface ProductReviewsSectionProps {
  product: ProductRecord;
  reviews: ReviewRecord[];
  setReviews: React.Dispatch<React.SetStateAction<ReviewRecord[]>>;
  user: PublicUser | null;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
}

export function ProductReviewsSection({
  product,
  reviews,
  setReviews,
  user,
  notify,
}: ProductReviewsSectionProps) {
  const reviewAbortRef = useRef<AbortController | null>(null);
  const [reviewIntel, setReviewIntel] = useState<ReviewIntelligenceResult | null>(null);
  const [loadingReviewAi, setLoadingReviewAi] = useState(true);
  const [newRating, setNewRating] = useState(5);
  const [newAuthor, setNewAuthor] = useState("");
  const [authorTouched, setAuthorTouched] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (user && !authorTouched) {
      setNewAuthor(user.name.split("(")[0].trim());
    }
  }, [user, authorTouched]);

  const trustedReviewsList = useMemo(() => reviews.filter((r) => !r.aiFlagged), [reviews]);
  const flaggedReviewsList = useMemo(() => reviews.filter((r) => r.aiFlagged), [reviews]);

  const displayRatingAvg = useMemo(() => {
    if (trustedReviewsList.length > 0) {
      return Number(
        (
          trustedReviewsList.reduce((s, r) => s + r.rating, 0) / trustedReviewsList.length
        ).toFixed(1)
      );
    }
    if (reviewIntel?.trustedRatingAvg !== undefined && reviewIntel.trustedRatingAvg !== null) {
      return reviewIntel.trustedRatingAvg;
    }
    return product.ratingAvg > 0 ? product.ratingAvg : null;
  }, [trustedReviewsList, reviewIntel, product.ratingAvg]);

  const fetchReviewIntel = async () => {
    reviewAbortRef.current?.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;
    setLoadingReviewAi(true);
    try {
      const res = await fetch(`/api/ai/reviews?product=${encodeURIComponent(product.slug)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok && !controller.signal.aborted) {
        setReviewIntel(await res.json());
      }
    } catch {
      // Ignore abort or transient network error
    } finally {
      if (reviewAbortRef.current === controller) {
        setLoadingReviewAi(false);
      }
    }
  };

  useEffect(() => {
    void fetchReviewIntel();
    return () => {
      reviewAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.slug]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          authorName: newAuthor.trim() || undefined,
          rating: newRating,
          comment: newComment,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.review) {
        notify(data.error || "Không thể gửi đánh giá lúc này — vui lòng thử lại", "error");
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setNewComment("");
      if (data.review.aiFlagged) {
        notify(
          `Hệ thống lọc phát hiện dấu hiệu spam/quảng cáo: ${data.review.aiFlagReason}`,
          "error"
        );
      } else {
        notify("Cảm ơn anh/chị đã gửi đánh giá sản phẩm!");
      }
      void fetchReviewIntel();
    } catch {
      notify("Lỗi kết nối khi gửi đánh giá — vui lòng thử lại", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  const aspectItems = reviewIntel?.aspectBreakdown ?? [
    { key: "pin", label: "Pin & Sạc", score: reviewIntel?.aspects.pin ?? 0 },
    { key: "camera", label: "Camera", score: reviewIntel?.aspects.camera ?? 0 },
    { key: "hieuNang", label: "Hiệu năng", score: reviewIntel?.aspects.hieuNang ?? 0 },
    { key: "manHinh", label: "Màn hình", score: reviewIntel?.aspects.manHinh ?? 0 },
  ];

  return (
      <section id="ai-reviews" className="bg-white rounded-[16px] border border-[#e4e4e7] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#18181b] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#d70018]" />
              <span>AI Tổng Hợp Đánh Giá Thực Tế & Bảo Vệ Review Xác Thực</span>
            </h2>
            <p className="text-xs text-[#71717a] mt-0.5">
              Tóm tắt khách quan điểm khen / lưu ý từ người mua thật và tự động lọc sạch bình luận spam quảng cáo
            </p>
          </div>
          {reviewIntel && reviewIntel.flaggedSpamCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[#fbe6e8] text-[#990011] text-[11px] font-bold">
              ✓ Đã tự động lọc {reviewIntel.flaggedSpamCount} bình luận spam
            </span>
          )}
        </div>

        {loadingReviewAi ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#d70018]" /> Đang tổng hợp trải nghiệm người mua...
          </div>
        ) : reviewIntel && reviewIntel.trustedReviews === 0 ? (
          <div className="p-6 rounded-xl bg-[#f7f7f8] border border-zinc-200 text-center space-y-1.5 text-xs">
            <p className="font-extrabold text-zinc-800 text-sm">
              Sản phẩm chưa có đánh giá xác thực từ khách hàng
            </p>
            <p className="text-zinc-600 max-w-lg mx-auto">{reviewIntel.summary}</p>
          </div>
        ) : (
          reviewIntel && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 rounded-xl bg-[#f7f7f8] p-4 space-y-3 border border-zinc-200/70">
                <div className="text-center pb-3 border-b border-zinc-200">
                  <div className="text-3xl font-black text-[#d70018]">
                    {(displayRatingAvg ?? reviewIntel.trustedRatingAvg ?? product.ratingAvg).toFixed(1)}/5
                  </div>
                  <div className="text-xs text-zinc-600 mt-0.5">
                    {trustedReviewsList.length} đánh giá xác thực / {reviews.length} tổng
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  {aspectItems.map((asp) => (
                    <div key={asp.key} className="space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{asp.label}</span>
                        <span className="text-zinc-900">{asp.score}/5 ★</span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${(asp.score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-8 space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-zinc-800 leading-relaxed">
                  <strong className="text-blue-900">Tóm tắt trải nghiệm người mua: </strong>
                  {reviewIntel.summary}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                    <p className="font-extrabold text-emerald-800 flex items-center gap-1.5">
                      <ThumbsUp className="w-4 h-4" /> Điểm khách hàng khen nhiều
                    </p>
                    <ul className="space-y-1 text-emerald-950">
                      {reviewIntel.pros.map((p, i) => (
                        <li key={i}>• {p}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                    <p className="font-extrabold text-amber-800 flex items-center gap-1.5">
                      <ThumbsDown className="w-4 h-4" /> Lưu ý khách quan
                    </p>
                    <ul className="space-y-1 text-amber-950">
                      {reviewIntel.cons.map((c, i) => (
                        <li key={i}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="font-semibold text-zinc-800 bg-[#f2f2f3] px-3 py-2 rounded-lg">
                  🎯 <strong>Phù hợp nhất cho:</strong> {reviewIntel.bestFor}
                </p>
              </div>
            </div>
          )
        )}

        {/* Write New Review Form */}
        <form onSubmit={handleSubmitReview} className="p-4 rounded-xl bg-[#f7f7f8] border border-zinc-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-zinc-900">
              Chia sẻ đánh giá trải nghiệm của bạn
            </h3>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Chọn ${star} sao`}
                  onClick={() => setNewRating(star)}
                  className="cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      star <= newRating ? "fill-amber-400 text-amber-400" : "text-zinc-300"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newAuthor}
              onChange={(e) => {
                setAuthorTouched(true);
                setNewAuthor(e.target.value);
              }}
              placeholder="Tên của bạn"
              className="h-9 px-3 rounded-lg bg-white border border-zinc-200 text-xs"
            />
            <input
              type="text"
              required
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Chia sẻ cảm nhận thực tế về chất lượng, độ bền, thời lượng pin hoặc dịch vụ CellphoneS..."
              className="sm:col-span-2 h-9 px-3 rounded-lg bg-white border border-zinc-200 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submittingReview}
            className="px-4 py-2 rounded-lg bg-[#d70018] hover:bg-[#990011] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {submittingReview ? "Đang kiểm duyệt & gửi..." : "Gửi đánh giá"}
          </button>
        </form>

        {/* Trusted Reviews List */}
        <div className="space-y-2.5">
          {trustedReviewsList.map((r) => (
            <div key={r.id} className="p-3.5 rounded-xl border bg-white border-zinc-200/80 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-900">{r.authorName}</span>
                  <span className="text-amber-500 font-bold">{"★".repeat(r.rating)}</span>
                  {r.isVerifiedPurchase && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                      ✓ Đã mua tại CellphoneS
                    </span>
                  )}
                </div>
              </div>
              <p className="text-zinc-700 leading-relaxed">{r.comment}</p>
            </div>
          ))}
        </div>

        {/* Collapsed Flagged Spam Accordion */}
        {flaggedReviewsList.length > 0 && (
          <details className="rounded-xl border border-red-200 bg-red-50/50 p-3 text-xs">
            <summary className="cursor-pointer font-bold text-red-800 flex items-center gap-1.5 select-none list-none">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                Đã tự động ẩn {flaggedReviewsList.length} bình luận nghi vấn spam / quảng cáo (bấm để xem chi tiết bộ lọc AI)
              </span>
              <ChevronDown className="w-3.5 h-3.5 ml-auto" />
            </summary>
            <div className="mt-3 space-y-2">
              {flaggedReviewsList.map((r) => (
                <div key={r.id} className="p-2.5 rounded-lg bg-white border border-red-200 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-zinc-800">{r.authorName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                      AI Spam Score: {Math.round((r.aiSpamScore ?? 0) * 100)}%
                    </span>
                  </div>
                  <p className="text-zinc-500 line-through">{redactSpamPreview(r.comment)}</p>
                  {r.aiFlagReason && (
                    <p className="text-[11px] text-red-700 font-semibold">
                      Lý do chặn: {r.aiFlagReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}
      </section>
  );
}
