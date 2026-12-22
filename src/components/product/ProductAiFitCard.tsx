"use client";

import React, { useEffect, useState } from "react";
import { Loader2, ShoppingCart, Sparkles } from "lucide-react";
import type { FitScoreBreakdown, ProductRecord } from "@/types";
import { formatVnd } from "@/lib/format";

interface ProductAiFitCardProps {
  product: ProductRecord;
  fitScores: FitScoreBreakdown[];
  activePrice: number;
  isOutOfStock: boolean;
  explainTrigger: number;
  onAddToCartNow: () => void;
}

export function ProductAiFitCard({
  product,
  fitScores,
  activePrice,
  isOutOfStock,
  explainTrigger,
  onAddToCartNow,
}: ProductAiFitCardProps) {
  // AI Spec Explainer state
  const [specExplain, setSpecExplain] = useState<{
    oneLineTakeaway: string;
    plainSpecs: { label: string; rawSpec: string; realWorldMeaning: string }[];
    shouldBuyIf: string[];
    skipIf: string[];
    aiMode: string;
  } | null>(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [explainError, setExplainError] = useState("");

  const loadSpecExplain = async () => {
    setLoadingExplain(true);
    setExplainError("");
    try {
      const res = await fetch("/api/ai/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "explain", slug: product.slug }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.explanation) {
        setExplainError(data.error || "Chưa thể dịch thông số lúc này, anh/chị thử bấm lại nhé.");
        return;
      }
      setSpecExplain({ ...data.explanation, aiMode: data.aiMode });
    } catch {
      setExplainError("Kết nối tạm gián đoạn — anh/chị thử lại sau vài giây nhé.");
    } finally {
      setLoadingExplain(false);
    }
  };

  useEffect(() => {
    if (explainTrigger > 0) {
      void loadSpecExplain();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [explainTrigger]);

  const handleAddActiveToCart = (_goToCart?: boolean) => onAddToCartNow();

  return (
          <section
            id="ai-fit-specs"
            className="rounded-[14px] border border-[#f3b0b7] bg-gradient-to-br from-[#fbe6e8]/45 via-white to-blue-50/40 p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#d70018] text-[#FFFDBC] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#18181b]">
                    AI Fit Score — Độ phù hợp theo nhu cầu thực tế
                  </h2>
                  <p className="text-[11px] text-[#71717a]">
                    Chấm điểm tự động đúng loại sản phẩm ({product.categoryName}) giúp anh/chị dễ chọn
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadSpecExplain()}
                disabled={loadingExplain}
                className="px-3 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#d70018] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                {loadingExplain ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#FFFDBC]" />
                )}
                <span>AI Dịch thông số dễ hiểu</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {fitScores.map((f) => {
                const notApp = f.applicable === false;
                return (
                  <div
                    key={f.persona}
                    className={`bg-white rounded-xl p-2.5 border border-[#e4e4e7] ${
                      notApp ? "opacity-55" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-[#27272a]">{f.label}</span>
                      <span className={`font-black ${notApp ? "text-zinc-400" : "text-[#d70018]"}`}>
                        {notApp ? "Không áp dụng" : `${f.score}% • ${f.verdict}`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          notApp
                            ? "bg-zinc-300"
                            : f.score >= 88
                            ? "bg-emerald-500"
                            : f.score >= 78
                            ? "bg-[#2563eb]"
                            : "bg-amber-500"
                        }`}
                        style={{ width: notApp ? "0%" : `${f.score}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#71717a] mt-1 line-clamp-1">{f.reasons[0]}</p>
                  </div>
                );
              })}
            </div>

            {explainError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
                <span>{explainError}</span>
                <button
                  type="button"
                  onClick={() => void loadSpecExplain()}
                  className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer shrink-0"
                >
                  Thử lại
                </button>
              </div>
            )}

            {specExplain && (
              <div className="bg-white rounded-xl border border-blue-200 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-blue-900">✦ AI Giải thích trải nghiệm đời thực:</p>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                    S-Ant Spec Advisor
                  </span>
                </div>
                <p className="text-[#18181b] font-semibold leading-relaxed">
                  {specExplain.oneLineTakeaway}
                </p>
                <div className="space-y-1.5">
                  {specExplain.plainSpecs.map((ps, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-[#f7f7f8]">
                      <span className="font-bold text-[#18181b]">{ps.label}:</span>{" "}
                      <span className="text-[#71717a]">({ps.rawSpec})</span> →{" "}
                      <span className="text-[#27272a]">{ps.realWorldMeaning}</span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="font-bold text-emerald-800 mb-1">✓ Rất đáng mua nếu bạn:</p>
                    <ul className="space-y-0.5 text-emerald-900">
                      {specExplain.shouldBuyIf.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                    <p className="font-bold text-amber-800 mb-1">! Cân nhắc thêm nếu:</p>
                    <ul className="space-y-0.5 text-amber-900">
                      {specExplain.skipIf.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => handleAddActiveToCart(true)}
                    className="px-4 py-2 rounded-xl cps-cta-gradient text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>{isOutOfStock ? "Tạm hết hàng" : `Đặt mua ngay giá ${formatVnd(activePrice)}`}</span>
                  </button>
                </div>
              </div>
            )}
          </section>
  );
}
