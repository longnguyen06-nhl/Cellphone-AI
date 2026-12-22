"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  Scale,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import type { FitScoreBreakdown, PersonaKey, ProductRecord } from "@/types";
import { calcMonthlyInstallment, formatVnd } from "@/lib/format";
import { useApp } from "@/components/AppProvider";

const PERSONAS: { key: PersonaKey; label: string }[] = [
  { key: "gaming", label: "🎮 Chơi game" },
  { key: "camera", label: "📸 Chụp ảnh & Video" },
  { key: "battery", label: "🔋 Pin trâu" },
  { key: "office", label: "💼 Văn phòng" },
  { key: "student", label: "🎓 Sinh viên" },
];

interface CompareResponse {
  persona: PersonaKey;
  personaLabel: string;
  categoryMismatch?: boolean;
  products: ProductRecord[];
  fitMatrix: {
    productId: string;
    slug: string;
    name: string;
    price: number;
    scores: FitScoreBreakdown[];
  }[];
  aiVerdict: {
    headline: string;
    winnerProductId: string;
    winnerReason: string;
    plainLanguageDifferences: { criterion: string; analysis: string }[];
    buyerAdviceByNeed: { need: string; pickName: string; reason: string }[];
  };
  aiMode: string;
}

function getEffectivePrice(p: ProductRecord): number {
  return p.isFlashSale && p.flashSalePrice
    ? Math.min(p.flashSalePrice, p.basePrice)
    : p.basePrice;
}

function CompareContent() {
  const searchParams = useSearchParams();
  const { compareSlugs, addProductQuickToCart } = useApp();

  const [allProducts, setAllProducts] = useState<ProductRecord[]>([]);
  const [slot1, setSlot1] = useState("iphone-18-pro");
  const [slot2, setSlot2] = useState("samsung-galaxy-s26-ultra");
  const [slot3, setSlot3] = useState("");
  const [persona, setPersona] = useState<PersonaKey>("gaming");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<CompareResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = (d.products || []) as ProductRecord[];
        setAllProducts(list);
        if (list.length >= 2) {
          setSlot1((prev) => (list.some((p) => p.slug === prev) ? prev : list[0].slug));
          setSlot2((prev) =>
            list.some((p) => p.slug === prev) ? prev : list[1].slug
          );
        }
      })
      .catch(() => {});
  }, []);

  // Tự động chọn sản phẩm đối đầu CÙNG DANH MỤC khi chỉ truyền 1 slug (ví dụ bấm "So sánh" từ PDP)
  const findSameCategoryPeer = (primarySlug: string, catalog: ProductRecord[]): string => {
    const first = catalog.find((p) => p.slug === primarySlug);
    if (!first) return primarySlug === "samsung-galaxy-s26-ultra" ? "iphone-18-pro" : "samsung-galaxy-s26-ultra";
    const sameCat = catalog
      .filter((p) => p.slug !== primarySlug && p.categorySlug === first.categorySlug)
      .sort(
        (a, b) =>
          Math.abs(getEffectivePrice(a) - getEffectivePrice(first)) -
          Math.abs(getEffectivePrice(b) - getEffectivePrice(first))
      );
    if (sameCat[0]) return sameCat[0].slug;
    const anyOther = catalog.find((p) => p.slug !== primarySlug);
    return anyOther?.slug || "";
  };

  useEffect(() => {
    const paramItems = searchParams.get("items")?.split(",").filter(Boolean) || [];
    const src = paramItems.length > 0 ? paramItems : compareSlugs;
    if (src.length === 0) return;

    const s1 = src[0];
    setSlot1(s1);
    if (src[1] && src[1] !== s1) {
      setSlot2(src[1]);
    } else if (allProducts.length > 0) {
      setSlot2(findSameCategoryPeer(s1, allProducts));
    } else if (s1 === "samsung-galaxy-s26-ultra") {
      setSlot2("iphone-18-pro");
    }
    setSlot3(src[2] && src[2] !== s1 && src[2] !== src[1] ? src[2] : "");
  }, [searchParams, compareSlugs, allProducts]);

  // Group sản phẩm theo danh mục trong dropdown <optgroup>
  const groupedProducts = useMemo(() => {
    const map = new Map<string, ProductRecord[]>();
    for (const p of allProducts) {
      const list = map.get(p.categoryName) || [];
      list.push(p);
      map.set(p.categoryName, list);
    }
    return Array.from(map.entries());
  }, [allProducts]);

  const runCompare = async (s1 = slot1, s2 = slot2, s3 = slot3, p = persona) => {
    const list = Array.from(new Set([s1, s2, s3].filter(Boolean)));
    if (list.length < 2) {
      setErrorMsg("Vui lòng chọn ít nhất 2 sản phẩm khác nhau để AI đối chiếu chính xác.");
      setResult(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/ai/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: list, persona: p }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult(null);
        setErrorMsg(data.error || "Không thể so sánh lúc này, anh/chị thử lại nhé.");
        return;
      }
      setResult(data);
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setResult(null);
        setErrorMsg("Kết nối tạm gián đoạn — anh/chị bấm thử lại nhé.");
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void runCompare(slot1, slot2, slot3, persona);
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot1, slot2, slot3, persona]);

  const specKeys = Array.from(
    new Set((result?.products || []).flatMap((p) => Object.keys(p.specs)))
  );

  const handleSlotChange = (index: 1 | 2 | 3, val: string) => {
    if (index === 1) {
      setSlot1(val);
      if (val && val === slot2) setSlot2(findSameCategoryPeer(val, allProducts));
      if (val && val === slot3) setSlot3("");
    } else if (index === 2) {
      setSlot2(val);
      if (val && val === slot1) setSlot1(findSameCategoryPeer(val, allProducts));
      if (val && val === slot3) setSlot3("");
    } else {
      setSlot3(val);
    }
  };

  const handleAutoSwitchSameCategory = () => {
    if (!slot1 || allProducts.length === 0) return;
    const peer = findSameCategoryPeer(slot1, allProducts);
    if (peer) {
      setSlot2(peer);
      setSlot3("");
    }
  };

  return (
    <div className="cps-container py-5 space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl cps-header-gradient text-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black flex items-center gap-2">
            <Scale className="w-6 h-6 text-[#FFFDBC]" />
            <span>AI So Sánh Thông Minh & Tư Vấn Chọn Sản Phẩm Chuẩn Gu</span>
          </h1>
          <p className="text-xs text-white/90 mt-1">
            Chọn 2–3 sản phẩm cùng phân khúc và nhu cầu thực tế — S-Ant AI chỉ rõ điểm hơn thua đời thực giúp anh/chị dễ chốt mua
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PERSONAS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPersona(p.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                persona === p.key
                  ? "bg-[#FFFDBC] text-[#990011] shadow"
                  : "bg-white/15 hover:bg-white/25 text-white"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Slot Selectors (Grouped by Category, Duplicate-Blocked) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#f7f7f8] p-4 rounded-2xl border border-zinc-200">
        {(
          [
            { idx: 1 as const, label: "Sản phẩm 1", val: slot1, other: [slot2, slot3], optional: false },
            { idx: 2 as const, label: "Sản phẩm 2", val: slot2, other: [slot1, slot3], optional: false },
            { idx: 3 as const, label: "Sản phẩm 3 (Tùy chọn)", val: slot3, other: [slot1, slot2], optional: true },
          ]
        ).map((slot) => (
          <div key={slot.label}>
            <label className="text-xs font-bold text-zinc-700 block mb-1">{slot.label}</label>
            <select
              value={slot.val}
              onChange={(e) => handleSlotChange(slot.idx, e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white border border-zinc-300 text-xs font-semibold"
            >
              {slot.optional && <option value="">— Không chọn —</option>}
              {groupedProducts.map(([catName, items]) => (
                <optgroup key={catName} label={catName}>
                  {items.map((p) => (
                    <option
                      key={p.id}
                      value={p.slug}
                      disabled={slot.other.includes(p.slug)}
                    >
                      {p.name.split("|")[0].trim()} ({formatVnd(getEffectivePrice(p))})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void runCompare(slot1, slot2, slot3, persona)}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-zinc-600">
          <Loader2 className="w-7 h-7 animate-spin text-[#d70018]" />
          <span>S-Ant AI đang chấm điểm Fit Score & phân tích chênh lệch thực tế...</span>
        </div>
      )}

      {result && !loading && (
        <div className="space-y-5">
          {/* Category Mismatch Helpful Banner */}
          {result.categoryMismatch && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Các sản phẩm đang chọn thuộc <strong>nhóm danh mục khác nhau</strong> — phù hợp mua bổ trợ nhau hơn là đặt lên bàn cân trực tiếp.
                </span>
              </div>
              <button
                type="button"
                onClick={handleAutoSwitchSameCategory}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer shrink-0"
              >
                Tự chọn đối thủ cùng danh mục
              </button>
            </div>
          )}

          {/* AI Winner Verdict Card */}
          <div className="rounded-2xl border-2 border-[#d70018] bg-gradient-to-br from-[#fbe6e8]/50 via-white to-blue-50/40 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#d70018] text-[#FFFDBC] text-[11px] font-bold">
                  <Award className="w-3.5 h-3.5" /> KẾT LUẬN TƯ VẤN CHỌN MUA ({result.personaLabel})
                </span>
                <h2 className="text-lg font-black text-zinc-900">{result.aiVerdict.headline}</h2>
                <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed max-w-3xl">
                  {result.aiVerdict.winnerReason}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {result.aiVerdict.plainLanguageDifferences.map((d, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-white border border-zinc-200">
                  <p className="font-extrabold text-[#990011] mb-1">✦ {d.criterion}</p>
                  <p className="text-zinc-700 leading-relaxed">{d.analysis}</p>
                </div>
              ))}
            </div>

            {/* Chốt nhanh theo nhu cầu thực tế (buyerAdviceByNeed) */}
            {result.aiVerdict.buyerAdviceByNeed && result.aiVerdict.buyerAdviceByNeed.length > 0 && (
              <div className="pt-2 border-t border-[#f3b0b7]/60 space-y-2">
                <p className="text-xs font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Chốt nhanh theo nhu cầu thực tế của bạn:
                </p>
                <div
                  className={`grid grid-cols-1 gap-2.5 text-xs ${
                    result.aiVerdict.buyerAdviceByNeed.length === 2
                      ? "md:grid-cols-2"
                      : "md:grid-cols-3"
                  }`}
                >
                  {result.aiVerdict.buyerAdviceByNeed.map((adv, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white/95 border border-emerald-200 space-y-1"
                    >
                      <p className="text-[11px] font-bold text-emerald-700">{adv.need}</p>
                      <p className="font-extrabold text-zinc-900">→ Chọn {adv.pickName}</p>
                      <p className="text-zinc-600 leading-relaxed">{adv.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Side-by-Side Product Cards + Fit Score Bars */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              result.products.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"
            }`}
          >
            {result.products.map((prod) => {
              const isWinner = result.aiVerdict.winnerProductId === prod.id;
              const matrixRow = result.fitMatrix.find((f) => f.productId === prod.id);
              const activePersonaObj = matrixRow?.scores.find((s) => s.persona === persona);
              const personaScore = activePersonaObj?.score ?? 80;
              const effPrice = getEffectivePrice(prod);
              const savings = Math.max(0, prod.originalPrice - effPrice);

              return (
                <div
                  key={prod.id}
                  className={`rounded-2xl bg-white p-4 border-2 flex flex-col ${
                    isWinner ? "border-[#d70018] shadow-lg" : "border-zinc-200"
                  }`}
                >
                  {isWinner && (
                    <div className="mb-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#d70018] text-white text-[10px] font-extrabold w-fit">
                      <Sparkles className="w-3 h-3 text-[#FFFDBC]" /> ĐỀ XUẤT HÀNG ĐẦU CHO {result.personaLabel.toUpperCase()}
                    </div>
                  )}
                  <img
                    src={prod.thumbnail}
                    alt={prod.name}
                    referrerPolicy="no-referrer"
                    className="h-36 w-full object-contain mb-3"
                  />
                  <Link
                    href={`/san-pham/${prod.slug}`}
                    className="text-sm font-extrabold text-zinc-900 hover:text-[#d70018] line-clamp-2"
                  >
                    {prod.name}
                  </Link>
                  <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                    <span className="text-base font-black text-[#c40016]">
                      {formatVnd(effPrice)}
                    </span>
                    {savings > 0 && (
                      <>
                        <del className="text-xs text-zinc-400">{formatVnd(prod.originalPrice)}</del>
                        <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[#fbe6e8] text-[#d70018]">
                          Tiết kiệm {formatVnd(savings)}
                        </span>
                      </>
                    )}
                  </div>
                  {effPrice >= 3_000_000 && (
                    <p className="text-[11px] text-[#2570eb] font-semibold mt-0.5">
                      Trả góp 0% chỉ từ {formatVnd(calcMonthlyInstallment(effPrice, 9, 20))}/tháng
                    </p>
                  )}

                  {/* Fit Score Breakdown */}
                  <div className="mt-3 pt-3 border-t border-zinc-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span>Điểm {result.personaLabel}</span>
                      <span className="text-[#d70018] text-sm font-black">
                        {activePersonaObj?.applicable === false ? "Không áp dụng" : `${personaScore}%`}
                      </span>
                    </div>
                    {(matrixRow?.scores || []).map((sc) => {
                      const notApp = sc.applicable === false;
                      return (
                        <div key={sc.persona} className={`space-y-0.5 ${notApp ? "opacity-50" : ""}`}>
                          <div className="flex justify-between text-[11px] text-zinc-600">
                            <span>{sc.label}</span>
                            <span className="font-bold text-zinc-900">
                              {notApp ? "N/A" : `${sc.score}%`}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                notApp
                                  ? "bg-zinc-300"
                                  : sc.persona === persona
                                  ? "bg-[#d70018]"
                                  : "bg-[#2570eb]"
                              }`}
                              style={{ width: notApp ? "0%" : `${sc.score}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => addProductQuickToCart(prod, 0)}
                    className="mt-4 w-full py-2.5 rounded-xl cps-cta-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" /> Chọn mua sản phẩm này
                  </button>
                </div>
              );
            })}
          </div>

          {/* Full Spec Table */}
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#f7f7f8] border-b border-zinc-200">
                  <th className="text-left p-3 font-extrabold text-zinc-700 w-44">Thông số kỹ thuật</th>
                  {result.products.map((p) => (
                    <th key={p.id} className="text-left p-3 font-extrabold text-zinc-900">
                      {p.name.split("|")[0].trim()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {specKeys.map((k, idx) => (
                  <tr key={k} className={idx % 2 === 0 ? "bg-white" : "bg-[#f7f7f8]/60"}>
                    <td className="p-3 font-bold text-zinc-700 border-b border-zinc-100">{k}</td>
                    {result.products.map((p) => (
                      <td key={p.id} className="p-3 text-zinc-800 border-b border-zinc-100">
                        {p.specs[k] || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="cps-container py-16 text-center text-sm">Đang tải AI So sánh...</div>}>
      <CompareContent />
    </Suspense>
  );
}
