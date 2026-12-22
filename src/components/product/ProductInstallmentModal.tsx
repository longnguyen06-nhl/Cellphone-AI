"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calculator, Loader2, ShoppingCart, Sparkles, X } from "lucide-react";
import type { ProductRecord, ProductVariantRecord } from "@/types";
import { formatVnd } from "@/lib/format";

interface ProductInstallmentModalProps {
  open: boolean;
  product: ProductRecord;
  activeVariant?: ProductVariantRecord;
  activePrice: number;
  isOutOfStock: boolean;
  isTradeInEligible: boolean;
  maxTradeInBonus: number;
  onClose: () => void;
  onBuyNow: () => void;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
}

export function ProductInstallmentModal({
  open,
  product,
  activeVariant,
  activePrice,
  isOutOfStock,
  isTradeInEligible,
  maxTradeInBonus,
  onClose,
  onBuyNow,
  notify,
}: ProductInstallmentModalProps) {
  const installAbortRef = useRef<AbortController | null>(null);
  const [monthlyIncomeInput, setMonthlyIncomeInput] = useState("15000000");
  const [downPct, setDownPct] = useState(20);
  const [installmentData, setInstallmentData] = useState<{
    variantLabel: string;
    effectivePrice: number;
    isFlashSale: boolean;
    eligible: boolean;
    isOverSafeCap: boolean;
    suggestedDownPct: number;
    installmentPlans: {
      months: number;
      downPayment: number;
      monthlyPayment: number;
      interestRate: number;
      incomeRatioPct: number;
      safetyLevel: "safe" | "caution" | "high";
      recommended: boolean;
    }[];
    financeAdvice: string;
    aiMode: string;
  } | null>(null);
  const [loadingInstallment, setLoadingInstallment] = useState(false);

  const parsedIncome = Math.max(
    1_000_000,
    Number(monthlyIncomeInput.replace(/\D/g, "")) || 15_000_000
  );

  const runInstallmentAdvisor = async (incomeVal = parsedIncome, downVal = downPct) => {
    installAbortRef.current?.abort();
    const controller = new AbortController();
    installAbortRef.current = controller;
    setLoadingInstallment(true);
    try {
      const res = await fetch("/api/ai/bundle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          product: product.slug,
          variantId: activeVariant?.id,
          monthlyIncome: incomeVal,
          downPaymentPercent: downVal,
          skipBundles: true,
        }),
      });
      if (controller.signal.aborted) return;
      if (res.ok) {
        setInstallmentData(await res.json());
      } else {
        notify("Không thể tính gói trả góp lúc này", "error");
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        notify("Kết nối gián đoạn khi tính phương án trả góp", "error");
      }
    } finally {
      if (installAbortRef.current === controller) {
        setLoadingInstallment(false);
      }
    }
  };

  useEffect(() => {
    if (open) {
      void runInstallmentAdvisor(parsedIncome, downPct);
    }
    return () => {
      installAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeVariant?.id]);

  if (!open) return null;

  const setInstallmentOpen = (val: boolean) => {
    if (!val) onClose();
  };
  const handleAddActiveToCart = (_goToCart?: boolean) => onBuyNow();

  return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Cố vấn Trả góp 0%"
          onClick={() => setInstallmentOpen(false)}
          className="fixed inset-0 z-[1300] bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="bg-[#2563eb] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5" />
                <div>
                  <h3 className="font-extrabold text-sm">AI Cố vấn Trả góp 0% CellphoneS</h3>
                  <p className="text-[11px] text-blue-100">
                    Đang tính cho: {activeVariant?.storage} - {activeVariant?.colorName} (
                    {formatVnd(activePrice)})
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại trả góp"
                onClick={() => setInstallmentOpen(false)}
                className="p-1 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Thu nhập hàng tháng (VNĐ)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={monthlyIncomeInput}
                    onChange={(e) => setMonthlyIncomeInput(e.target.value.replace(/[^\d]/g, ""))}
                    placeholder="VD: 15000000"
                    className="w-full h-9 px-3 rounded-lg border border-zinc-300 font-semibold"
                  />
                  <span className="text-[10px] text-zinc-500 mt-0.5 block">
                    ≈ {formatVnd(parsedIncome)}/tháng
                  </span>
                </div>
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Trả trước (%)</label>
                  <select
                    value={downPct}
                    onChange={(e) => setDownPct(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg border border-zinc-300 bg-white font-semibold"
                  >
                    <option value={0}>0% (Qua thẻ tín dụng)</option>
                    <option value={20}>20%</option>
                    <option value={30}>30%</option>
                    <option value={40}>40%</option>
                    <option value={50}>50%</option>
                    <option value={60}>60%</option>
                    <option value={70}>70%</option>
                    <option value={80}>80%</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void runInstallmentAdvisor(parsedIncome, downPct)}
                disabled={loadingInstallment}
                className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-[#d70018] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {loadingInstallment ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#FFFDBC]" />
                )}
                <span>Phân tích gói trả góp 0% tối ưu</span>
              </button>

              {installmentData && (
                <div className="space-y-3">
                  <div
                    className={`p-3 rounded-xl border leading-relaxed ${
                      installmentData.isOverSafeCap
                        ? "bg-amber-50 border-amber-300 text-amber-950"
                        : "bg-blue-50 border-blue-200 text-blue-950"
                    }`}
                  >
                    <strong>✦ Lời khuyên dòng tiền: </strong>
                    {installmentData.financeAdvice.replace(/\*\*/g, "")}
                  </div>

                  {installmentData.isOverSafeCap && installmentData.eligible && (
                    <div className="flex flex-wrap gap-2">
                      {(() => {
                        const nextDown = Math.min(
                          80,
                          Math.ceil(installmentData.suggestedDownPct / 10) * 10
                        );
                        return nextDown > downPct ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDownPct(nextDown);
                              void runInstallmentAdvisor(parsedIncome, nextDown);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                          >
                            Thử trả trước {nextDown}%
                          </button>
                        ) : null;
                      })()}
                      {isTradeInEligible && (
                        <Link
                          href={`/thu-cu-doi-moi?target=${encodeURIComponent(product.slug)}`}
                          onClick={() => setInstallmentOpen(false)}
                          className="px-3 py-1.5 rounded-lg bg-[#fbe6e8] text-[#990011] font-bold hover:bg-[#f3b0b7]/60"
                        >
                          Kết hợp Thu cũ giảm thêm đến {formatVnd(maxTradeInBonus)} →
                        </Link>
                      )}
                    </div>
                  )}

                  {installmentData.eligible && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {installmentData.installmentPlans.map((pl) => {
                          const safetyBadge =
                            pl.safetyLevel === "safe"
                              ? "bg-emerald-100 text-emerald-800"
                              : pl.safetyLevel === "caution"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-700";
                          return (
                            <div
                              key={pl.months}
                              className={`p-3 rounded-xl border ${
                                pl.recommended
                                  ? "border-[#d70018] bg-[#fbe6e8]/40"
                                  : "border-zinc-200 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-extrabold text-zinc-900">{pl.months} tháng</span>
                                {pl.recommended ? (
                                  <span className="px-1.5 py-0.5 rounded bg-[#d70018] text-white text-[9px] font-bold">
                                    Khuyên chọn
                                  </span>
                                ) : (
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${safetyBadge}`}>
                                    {pl.incomeRatioPct}% TN
                                  </span>
                                )}
                              </div>
                              <div className="text-sm font-black text-[#c40016] mt-1">
                                {formatVnd(pl.monthlyPayment)}/tháng
                              </div>
                              <div className="text-[10.5px] text-zinc-500">
                                Trả trước: {formatVnd(pl.downPayment)} • Lãi 0% ({pl.incomeRatioPct}% thu nhập)
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => {
                          setInstallmentOpen(false);
                          handleAddActiveToCart(true);
                        }}
                        className="w-full py-2.5 rounded-xl cps-cta-gradient text-white font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        <span>{isOutOfStock ? "Tạm hết hàng" : "Chốt mua Trả góp 0% ngay"}</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
  );
}
