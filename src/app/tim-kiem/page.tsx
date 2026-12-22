"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Camera, Filter, Loader2, Search, Sparkles } from "lucide-react";
import type { BrandRecord, CategoryRecord, ProductRecord } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { useApp } from "@/components/AppProvider";

function getDisplayPrice(p: ProductRecord): number {
  return p.isFlashSale && p.flashSalePrice
    ? Math.min(p.flashSalePrice, p.basePrice)
    : p.basePrice;
}

const EXAMPLE_CHIPS = [
  "điện thoại pin trâu chụp ảnh đẹp dưới 16 triệu",
  "củ sạc nhanh iPhone dưới 600k",
  "laptop mỏng nhẹ học lập trình dưới 26 triệu",
  "tai nghe chống ồn ANC nghe lâu",
];

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setVisualSearchOpen } = useApp();

  const initialQ = searchParams.get("q") || "";
  const initialCat = searchParams.get("category") || "all";
  const initialBrand = searchParams.get("brand") || "all";
  const initialNeed = searchParams.get("need") || "";
  const initialFlash = searchParams.get("flashSale") === "true";

  const [query, setQuery] = useState(initialQ);
  const [category, setCategory] = useState(initialCat);
  const [brand, setBrand] = useState(initialBrand);
  const [sort, setSort] = useState<"popular" | "price-asc" | "price-desc" | "rating">("popular");
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [aiResult, setAiResult] = useState<{
    isOffTopic?: boolean;
    recognizedLabel: string;
    explanation: string;
    suggestedQueries?: string[];
    aiMode: string;
    results: { product: ProductRecord; score: number; matchReason: string }[];
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const lastRunQueryRef = useRef<string>("");

  useEffect(() => {
    setQuery(initialQ);
    setCategory(initialCat);
    setBrand(initialBrand);
  }, [initialQ, initialCat, initialBrand]);

  const fetchCatalog = async (opts?: {
    cat?: string;
    br?: string;
    srt?: string;
    qFallback?: string;
    clearExtraFilters?: boolean;
  }) => {
    setLoading(true);
    try {
      const c = opts?.cat ?? category;
      const b = opts?.br ?? brand;
      const s = opts?.srt ?? sort;
      const sp = new URLSearchParams();
      if (c !== "all") sp.set("category", c);
      if (b !== "all") sp.set("brand", b);
      if (!opts?.clearExtraFilters && initialNeed) sp.set("need", initialNeed);
      if (!opts?.clearExtraFilters && initialFlash) sp.set("flashSale", "true");
      if (opts?.qFallback) sp.set("q", opts.qFallback);
      sp.set("sort", s);

      const res = await fetch(`/api/products?${sp.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        setCategories(data.categories || []);
        setBrands(data.brands || []);
      }
    } catch {
      // keep existing state cleanly on transient error
    } finally {
      setLoading(false);
    }
  };

  const runSemanticAi = async (
    text: string,
    syncUrl = false,
    filterOverride?: { cat?: string; br?: string }
  ) => {
    const clean = text.trim();
    const nextCat = filterOverride?.cat ?? category;
    const nextBr = filterOverride?.br ?? brand;

    if (syncUrl) {
      if (clean !== initialQ.trim()) {
        lastRunQueryRef.current = clean;
      }
      const sp = new URLSearchParams();
      if (clean) sp.set("q", clean);
      if (nextCat !== "all") sp.set("category", nextCat);
      if (nextBr !== "all") sp.set("brand", nextBr);
      router.replace(`/tim-kiem${sp.toString() ? `?${sp.toString()}` : ""}`, { scroll: false });
    }

    if (!clean) {
      abortRef.current?.abort();
      setAiResult(null);
      setAiError("");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAiLoading(true);
    setAiError("");
    try {
      const res = await fetch("/api/ai/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: clean }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(data.error || "Không thể tìm kiếm thông minh lúc này, anh/chị thử lại nhé.");
        return;
      }
      setAiResult({
        isOffTopic: Boolean(data.isOffTopic),
        recognizedLabel: data.recognizedLabel || `Kết quả cho "${clean}"`,
        explanation: data.explanation || "",
        suggestedQueries: Array.isArray(data.suggestedQueries) ? data.suggestedQueries : undefined,
        aiMode: data.aiMode || "hybrid-fallback",
        results: Array.isArray(data.results) ? data.results : [],
      });
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setAiError("Kết nối tìm kiếm tạm gián đoạn — anh/chị vui lòng thử lại.");
      }
    } finally {
      if (abortRef.current === controller) {
        setAiLoading(false);
      }
    }
  };

  useEffect(() => {
    void fetchCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, brand, sort, initialNeed, initialFlash]);

  useEffect(() => {
    const cleanInit = initialQ.trim();
    if (cleanInit) {
      if (lastRunQueryRef.current === cleanInit) {
        lastRunQueryRef.current = "";
        return;
      }
      void runSemanticAi(cleanInit, false);
    } else {
      lastRunQueryRef.current = "";
      abortRef.current?.abort();
      setAiResult(null);
      setAiError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQ]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleResetAll = () => {
    abortRef.current?.abort();
    setAiResult(null);
    setAiError("");
    setQuery("");
    setCategory("all");
    setBrand("all");
    setSort("popular");
    router.replace("/tim-kiem", { scroll: false });
    void fetchCatalog({ cat: "all", br: "all", srt: "popular", clearExtraFilters: true });
  };

  // Khi đang có aiResult, vẫn GIỮ kết quả AI và áp lọc danh mục / hãng / sắp xếp mượt ngay trên tập kết quả AI!
  const displayedList = useMemo(() => {
    if (!aiResult) return products;
    let list = aiResult.results.map((r) => r.product);
    if (category !== "all") list = list.filter((p) => p.categorySlug === category);
    if (brand !== "all") list = list.filter((p) => p.brandSlug === brand);
    if (sort === "price-asc") {
      list = [...list].sort((a, b) => getDisplayPrice(a) - getDisplayPrice(b));
    } else if (sort === "price-desc") {
      list = [...list].sort((a, b) => getDisplayPrice(b) - getDisplayPrice(a));
    } else if (sort === "rating") {
      list = [...list].sort((a, b) => b.ratingAvg - a.ratingAvg);
    }
    return list;
  }, [aiResult, products, category, brand, sort]);

  const reasonMap = useMemo(
    () => new Map(aiResult?.results.map((r) => [r.product.id, r.matchReason]) || []),
    [aiResult]
  );

  return (
    <div className="cps-container py-5 space-y-5">
      {/* Semantic Search Bar Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#071011] via-[#3d0810] to-[#d70018] p-5 text-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg sm:text-xl font-black flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#FFFDBC]" />
              <span>Tìm kiếm thông minh theo nhu cầu & hình ảnh</span>
            </h1>
            <p className="text-xs text-zinc-200 mt-0.5">
              Mô tả tự nhiên nhu cầu, tầm giá hoặc tải ảnh sản phẩm — S-Ant AI lọc ngay deal chuẩn chính hãng
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVisualSearchOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#FFFDBC] text-[#990011] text-xs font-extrabold flex items-center gap-1.5 hover:bg-amber-100 cursor-pointer"
          >
            <Camera className="w-4 h-4" /> Tìm bằng hình ảnh
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSemanticAi(query, true);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Thử gõ: "điện thoại pin trâu chụp đẹp dưới 16 triệu" hoặc "củ sạc nhanh iPhone dưới 600k"'
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-white text-zinc-900 text-xs sm:text-sm focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={aiLoading}
            className="px-5 h-11 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#FFFDBC]" />}
            <span>Tìm ngay</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {EXAMPLE_CHIPS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setQuery(ex);
                setCategory("all");
                setBrand("all");
                void runSemanticAi(ex, true, { cat: "all", br: "all" });
              }}
              className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              “{ex}”
            </button>
          ))}
        </div>
      </div>

      {aiError && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{aiError}</span>
          </div>
          <button
            type="button"
            onClick={() => void runSemanticAi(query, false)}
            className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* AI Semantic Result / Off-Topic Summary */}
      {aiResult && (
        <div
          className={`p-4 rounded-2xl border flex flex-wrap items-start justify-between gap-3 text-xs ${
            aiResult.isOffTopic
              ? "bg-amber-50 border-amber-200"
              : "bg-[#fbe6e8]/60 border-[#f3b0b7]"
          }`}
        >
          <div className="space-y-1.5 max-w-3xl">
            <p
              className={`font-extrabold flex items-center gap-1.5 ${
                aiResult.isOffTopic ? "text-amber-900" : "text-[#990011]"
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{aiResult.recognizedLabel}</span>
            </p>
            <p className="text-zinc-700 leading-relaxed">
              {aiResult.explanation.replace(/\*\*/g, "")}
            </p>
            {aiResult.suggestedQueries && aiResult.suggestedQueries.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {aiResult.suggestedQueries.map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => {
                      setQuery(sq);
                      setCategory("all");
                      setBrand("all");
                      void runSemanticAi(sq, true, { cat: "all", br: "all" });
                    }}
                    className="px-2.5 py-1 rounded-full bg-white border border-zinc-200 hover:border-[#d70018] hover:text-[#d70018] text-[11px] font-semibold text-zinc-700 cursor-pointer"
                  >
                    🔍 {sq}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3 py-1.5 rounded-lg bg-white border border-zinc-300 font-bold text-zinc-700 hover:border-[#d70018] hover:text-[#d70018] cursor-pointer"
            >
              Xem toàn bộ sản phẩm
            </button>
          </div>
        </div>
      )}

      {/* Standard Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f7f7f8] p-3 rounded-xl border border-zinc-200 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-zinc-700 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Bộ lọc:
          </span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white border border-zinc-300 font-semibold"
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </select>

          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white border border-zinc-300 font-semibold"
          >
            <option value="all">Tất cả thương hiệu</option>
            {brands.map((b) => (
              <option key={b.id} value={b.slug}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-zinc-500">Sắp xếp:</span>
          {(
            [
              ["popular", "Nổi bật"],
              ["price-asc", "Giá thấp → cao"],
              ["price-desc", "Giá cao → thấp"],
              ["rating", "Đánh giá cao"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setSort(val)}
              className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                sort === val
                  ? "bg-[#d70018] text-white border-[#d70018]"
                  : "bg-white text-zinc-700 border-zinc-200 hover:border-[#d70018]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {(loading && !aiResult) || aiLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#d70018]" />
          <span>S-Ant AI đang lọc sản phẩm phù hợp nhất cho anh/chị...</span>
        </div>
      ) : displayedList.length === 0 ? (
        <div className="py-14 px-6 text-center space-y-3 bg-[#f7f7f8] rounded-2xl border border-zinc-200">
          <p className="text-sm font-bold text-zinc-800">
            {aiResult?.isOffTopic
              ? "Thanh tìm kiếm chỉ hỗ trợ sản phẩm công nghệ tại CellphoneS."
              : "Chưa tìm thấy sản phẩm khớp với bộ lọc hiện tại."}
          </p>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Anh/chị thử nới rộng bộ lọc danh mục/thương hiệu hoặc bấm nút bên dưới để khám phá toàn bộ deal chính hãng hôm nay nhé!
          </p>
          <button
            type="button"
            onClick={handleResetAll}
            className="px-4 py-2 rounded-xl cps-cta-gradient text-white text-xs font-bold cursor-pointer"
          >
            Xem toàn bộ sản phẩm đang ưu đãi
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {displayedList.map((p) => (
            <ProductCard key={p.id} product={p} matchReason={reasonMap.get(p.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="cps-container py-16 text-center text-sm">Đang tải tìm kiếm thông minh...</div>}>
      <SearchContent />
    </Suspense>
  );
}
