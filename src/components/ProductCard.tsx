"use client";

import React from "react";
import Link from "next/link";
import { Heart, Sparkles, Star, Truck } from "lucide-react";
import type { ProductRecord } from "@/types";
import {
  calcDiscountPercent,
  calcSmemberDiscount,
  formatVnd,
  getEffectiveProductPrice,
} from "@/lib/format";
import { useApp } from "@/components/AppProvider";
import { CPS_MEDIA } from "@/data/cellphones-media";

export type ProductCardVariant = "default" | "flash" | "hotsale" | "suggested" | "dealsoc";

interface ProductCardProps {
  product: ProductRecord;
  variant?: ProductCardVariant;
  fitBadge?: { label: string; score: number };
  matchReason?: string;
  isUpcoming?: boolean;
}

export function ProductCard({
  product,
  variant = "default",
  fitBadge,
  matchReason,
  isUpcoming = false,
}: ProductCardProps) {
  const { compareSlugs, toggleCompare, wishlistIds, toggleWishlist, user } = useApp();
  const isCompared = compareSlugs.includes(product.slug);
  const isWished = wishlistIds.includes(product.id);

  const displayPrice = getEffectiveProductPrice(product);
  const discountPct = calcDiscountPercent(displayPrice, product.originalPrice);
  const smemberSave = calcSmemberDiscount(displayPrice, user?.smemberTier || "S_NEW", {
    isStudent: user?.isStudent,
    isBusiness: user?.isBusiness,
  });
  const studentSave =
    product.categorySlug === "laptop" ||
    product.categorySlug === "may-tinh-bang" ||
    (product.needTags.includes("Sinh viên") && variant === "default")
      ? Math.min(700_000, Math.round(displayPrice * 0.02))
      : 0;

  const quota = product.flashSaleQuota || 20;
  const sold = isUpcoming ? 0 : product.flashSaleSold || 0;
  const soldPct = Math.min(100, Math.round((sold / quota) * 100));

  // === VARIANT 1: EXACT FLASHSALE XẢ KHO CARD (~302px height, rounded-[12px], NO ribbons, S-Ant bar) ===
  if (variant === "flash") {
    return (
      <div className="group relative bg-white rounded-[12px] p-2.5 cps-shadow-top-200 hover:shadow-lg transition-all flex flex-col">
        <Link
          href={`/san-pham/${product.slug}`}
          className="block relative h-[146px] md:h-[158px] w-full px-2 pt-1 pb-1 overflow-hidden bg-white"
        >
          <img
            src={product.thumbnail}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const el = e.currentTarget;
              if (!el.dataset.fb) {
                el.dataset.fb = "1";
                el.src = "/images/prod-iphone-black.jpg";
              }
            }}
            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        </Link>

        <Link
          href={`/san-pham/${product.slug}`}
          className="mt-1 text-[13px] md:text-[13.5px] font-semibold text-[#18181b] leading-[1.35] line-clamp-3 min-h-[54px] hover:text-[#d70018] transition-colors"
        >
          {product.name}
        </Link>

        <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
          <span className="text-[15.5px] font-bold text-[#d70018]">{formatVnd(displayPrice)}</span>
          {product.originalPrice > displayPrice && (
            <del className="text-[12.5px] text-[#a1a1aa]">{formatVnd(product.originalPrice)}</del>
          )}
        </div>

        {/* Exact CellphoneS Running S-Ant Opaque Pink Progress Bar (h-[15px], zero red stub when sold===0) */}
        <div className="mt-auto pt-2 pb-0.5 pl-4 pr-2">
          <div className="relative h-[15px] rounded-full bg-[#f4adb6] flex items-center justify-center">
            {sold > 0 && (
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-[#d70018]"
                style={{ width: `${Math.max(12, soldPct)}%` }}
              />
            )}
            <img
              src={CPS_MEDIA.flashAntIcon}
              alt="Flash Sale"
              referrerPolicy="no-referrer"
              className="w-[26px] h-[26px] object-contain absolute top-1/2 -left-3.5 -translate-y-1/2 z-20 pointer-events-none"
            />
            <span className="relative z-10 text-[10.5px] font-semibold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)] pl-2.5">
              Đã bán {sold}/{quota} suất
            </span>
          </div>
        </div>
      </div>
    );
  }

  // === VARIANTS 2–4: HOTSALE, SUGGESTED, DEALSOC, DEFAULT (Exact CellphoneS rounded-[16px]) ===
  const showInstallmentRibbon =
    displayPrice >= 3_000_000 &&
    (variant === "hotsale" || variant === "default" || variant === "suggested");
  const showSmemberPill = variant !== "hotsale";
  const showPromoBox = Boolean(matchReason) || variant === "default" || variant === "dealsoc";
  const showRatingStar = variant !== "suggested" && product.ratingAvg > 0;

  return (
    <div className="group relative bg-white rounded-[16px] border border-zinc-100/90 cps-shadow-50 hover:shadow-lg transition-all flex flex-col p-2.5 pt-3.5">
      {/* Top-Left Exact CellphoneS 2025 Red Discount Ribbon (with fallback red bg) */}
      {discountPct > 0 && (
        <div
          className="absolute -top-[4px] left-0 z-10 h-[24px] min-w-[76px] flex items-center justify-center px-2.5 text-white text-[11px] font-bold bg-no-repeat bg-center rounded-r-full"
          style={{
            backgroundColor: "#d70018",
            backgroundImage: `url("${CPS_MEDIA.discountRibbon}")`,
            backgroundSize: "100% 100%",
          }}
        >
          <span>Giảm {discountPct}%</span>
        </div>
      )}

      {/* Top-Right Exact CellphoneS 2025 Blue Installment Ribbon (cleanly tucked inside right edge) */}
      {showInstallmentRibbon && (
        <div
          className="absolute top-1 right-1 z-10 h-[24px] min-w-[78px] flex items-center justify-center px-2 text-[#2570eb] text-[10px] font-semibold bg-no-repeat bg-center"
          style={{
            backgroundImage: `url("${CPS_MEDIA.installmentRibbon}")`,
            backgroundSize: "100% 100%",
          }}
        >
          <span>Trả góp 0%</span>
        </div>
      )}

      {/* Product Image */}
      <Link
        href={`/san-pham/${product.slug}`}
        className={`block relative w-full mb-2 overflow-hidden rounded-[12px] bg-white mt-3 ${
          variant === "hotsale" ? "h-[172px] md:h-[182px]" : "aspect-square"
        }`}
      >
        <img
          src={product.thumbnail}
          alt={product.name}
          referrerPolicy="no-referrer"
          onError={(e) => {
            const el = e.currentTarget;
            if (!el.dataset.fb) {
              el.dataset.fb = "1";
              el.src = "/images/prod-iphone-black.jpg";
            }
          }}
          className="w-full h-full object-contain scale-90 group-hover:scale-95 transition-transform duration-300"
          loading="lazy"
        />
        {fitBadge && (
          <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900/90 text-[#FFFDBC] text-[10px] font-bold shadow">
            <Sparkles className="w-2.5 h-2.5" />
            {fitBadge.label}: {fitBadge.score}%
          </span>
        )}
      </Link>

      {/* Product Title */}
      <Link
        href={`/san-pham/${product.slug}`}
        className="text-[13.5px] font-bold text-[#18181b] leading-[1.35] line-clamp-2 min-h-[37px] hover:text-[#d70018] transition-colors"
      >
        {product.name}
      </Link>

      {/* Price Row (Consistent CellphoneS Crimson #d70018) */}
      <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
        <span className="text-[15.5px] font-bold text-[#d70018]">{formatVnd(displayPrice)}</span>
        {product.originalPrice > displayPrice && (
          <del className="text-[12px] text-[#a1a1aa]">{formatVnd(product.originalPrice)}</del>
        )}
      </div>

      {/* Smember + S-Student Discount Pills (hide 0đ for S_NULL tier) */}
      {showSmemberPill && (smemberSave > 0 || studentSave > 0) && (
        <div className="mt-1.5 flex flex-col gap-1">
          {smemberSave > 0 && (
            <span className="block w-full bg-[#dbe8fe] text-[#1e478a] text-[10.5px] font-medium px-2 py-0.5 rounded-[4px] truncate">
              Smember giảm đến {formatVnd(smemberSave)}
            </span>
          )}
          {studentSave > 0 && (
            <span className="block w-full bg-[#ede9fe] text-[#5b21b6] text-[10.5px] font-medium px-2 py-0.5 rounded-[4px] truncate">
              S-Student giảm thêm {formatVnd(studentSave)}
            </span>
          )}
        </div>
      )}

      {/* Optional Gray Promo Box (Exact CellphoneS bg-[#f2f2f3] rounded-[4px]) */}
      {showPromoBox && (
        <div className="mt-2 bg-[#f2f2f3] rounded-[4px] px-2 py-1.5 text-[11px] text-[#18181b] line-clamp-2 min-h-[36px]">
          {matchReason ? (
            <span className="text-[#990011] font-medium">✨ AI: {matchReason}</span>
          ) : variant === "dealsoc" ? (
            <span>Giảm thêm 8% tự động khi mua kèm iPhone / Laptop chính hãng.</span>
          ) : (
            <span>Không phí chuyển đổi khi trả góp 0% kỳ hạn 3–9 tháng, thu cũ trợ giá cao.</span>
          )}
        </div>
      )}

      {/* Bottom Utility Row: Express 2 Giờ Speed-Lines Badge + Optional Star + Crisp Outline Heart */}
      <div className="mt-auto pt-2.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center">
            <svg
              width="12"
              height="16"
              viewBox="0 0 12 16"
              fill="none"
              aria-hidden="true"
              className="-mr-1 shrink-0"
            >
              <path d="M5 4H12V5.6H4L5 4Z" fill="#2570eb" />
              <path d="M2 7.2H12V8.8H1L2 7.2Z" fill="#2570eb" />
              <path d="M4.5 10.4H12V12H3.5L4.5 10.4Z" fill="#2570eb" />
            </svg>
            <span className="inline-flex items-center gap-1 bg-[#2570eb] text-white text-[10.5px] font-bold pl-1.5 pr-2 py-0.5 rounded-[4px]">
              <Truck className="w-3 h-3" /> 2 Giờ
            </span>
          </span>
          {showRatingStar && (
            <span className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[#18181b]">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {product.ratingAvg % 1 === 0 ? product.ratingAvg.toFixed(0) : product.ratingAvg.toFixed(1)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label="Yêu thích"
          className="p-1 rounded-full hover:bg-[#dbe8fe]/60 transition cursor-pointer"
        >
          <Heart
            strokeWidth={1.6}
            className={`w-[19px] h-[19px] ${
              isWished ? "fill-[#d70018] text-[#d70018]" : "text-[#2570eb]"
            }`}
          />
        </button>
      </div>

      {/* Borderless Compare Checkbox (Exact CellphoneS Style: no top divider) */}
      <label className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[#2570eb] font-medium cursor-pointer select-none">
        <input
          type="checkbox"
          checked={isCompared}
          onChange={() => toggleCompare(product.slug, product.name)}
          className="w-4 h-4 rounded-[4px] border border-[#cfcfd3] accent-[#2570eb] cursor-pointer"
        />
        <span>{isCompared ? "Đã chọn so sánh" : "So sánh"}</span>
      </label>
    </div>
  );
}
