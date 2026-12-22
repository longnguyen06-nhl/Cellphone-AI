"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import type { CartItem } from "@/types";
import type { TradeInSession } from "@/components/AppProvider";
import { formatVnd } from "@/lib/format";

interface CartItemsStepProps {
  cart: CartItem[];
  selectedVariantIds: string[];
  allSelected: boolean;
  toggleSelectAll: () => void;
  toggleSelectItem: (variantId: string) => void;
  removeFromCart: (variantId: string) => void;
  updateCartQty: (variantId: string, delta: number) => void;
  updateCartItemWarranty: (variantId: string, pkg?: CartItem["warrantyPackage"]) => void;
  bundleDiscount: number;
  bundleSavings: { matchedAccessories: { productName: string; discount: number }[] };
  tradeInSession: TradeInSession | null;
  appliedTradeInCredit: number;
  setTradeInSession: (s: TradeInSession | null) => void;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
}

export function CartItemsStep({
  cart,
  selectedVariantIds,
  allSelected,
  toggleSelectAll,
  toggleSelectItem,
  removeFromCart,
  updateCartQty,
  updateCartItemWarranty,
  bundleDiscount,
  bundleSavings,
  tradeInSession,
  appliedTradeInCredit,
  setTradeInSession,
  notify,
}: CartItemsStepProps) {
  return (
          <div className="pt-3 space-y-3">
            {/* Select All Toolbar */}
            <div className="flex items-center justify-between px-1 text-[13.5px]">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="w-[18px] h-[18px] accent-[#d70018] rounded cursor-pointer"
                />
                <span className="font-medium text-zinc-800">
                  Chọn tất cả ({cart.length} sản phẩm)
                </span>
              </label>
              {selectedVariantIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    selectedVariantIds.forEach((id) => removeFromCart(id));
                    notify("Đã xóa sản phẩm đã chọn khỏi giỏ hàng", "info");
                  }}
                  className="text-[12.5px] italic text-zinc-500 hover:text-[#d70018] cursor-pointer"
                >
                  Xóa sản phẩm đã chọn
                </button>
              )}
            </div>

            {/* Cart Item Cards */}
            {cart.map((item) => {
              const checked = selectedVariantIds.includes(item.variantId);
              return (
                <div
                  key={item.variantId}
                  className="bg-white rounded-[12px] border border-[#e5e7eb] p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectItem(item.variantId)}
                      className="w-[18px] h-[18px] mt-1 accent-[#d70018] rounded cursor-pointer shrink-0"
                    />
                    <Link href={`/san-pham/${item.slug}`} className="shrink-0">
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        referrerPolicy="no-referrer"
                        className="w-[84px] h-[84px] object-contain rounded-[8px] border border-zinc-100 bg-white p-1"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/san-pham/${item.slug}`}
                          className="text-[14px] font-semibold text-zinc-900 hover:text-[#d70018] line-clamp-2 leading-snug"
                        >
                          {item.productName}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          aria-label="Xóa sản phẩm"
                          className="p-1 text-zinc-400 hover:text-[#d70018] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-[17px] h-[17px]" />
                        </button>
                      </div>
                      <p className="text-[12px] text-zinc-500 mt-0.5">{item.variantLabel}</p>

                      <div className="flex items-end justify-between gap-2 mt-3">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="text-[15.5px] font-bold text-[#d70018]">
                            {formatVnd(item.unitPrice)}
                          </span>
                          {item.originalPrice > item.unitPrice && (
                            <span className="text-[12.5px] text-zinc-400 line-through">
                              {formatVnd(item.originalPrice)}
                            </span>
                          )}
                        </div>

                        <div className="inline-flex items-center bg-[#f3f4f6] rounded-[6px] overflow-hidden border border-[#e5e7eb]">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.variantId, -1)}
                            className="w-7 h-7 flex items-center justify-center text-zinc-700 hover:bg-zinc-200 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-[13px] font-semibold text-zinc-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.variantId, 1)}
                            className="w-7 h-7 flex items-center justify-center text-zinc-700 hover:bg-zinc-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CellphoneS Protection Strip (Synced with Selected Care Package!) */}
                  <div className="pt-2.5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-[12px] text-zinc-600">
                    {item.warrantyPackage ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[#d70018] font-semibold">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>
                            {item.warrantyPackage.title} (+{formatVnd(item.warrantyPackage.price)})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartItemWarranty(item.variantId, undefined)}
                          className="text-[11.5px] text-zinc-500 hover:text-[#d70018] underline cursor-pointer"
                        >
                          Bỏ gói
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#d70018] shrink-0" />
                        <span>
                          Bảo hành chính hãng 12 tháng · Đổi mới 30 ngày tại CellphoneS
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* AI Bundle Savings Banner */}
            {bundleDiscount > 0 && (
              <div className="rounded-[12px] bg-emerald-50 border border-emerald-200 p-3.5 text-[12.5px] text-emerald-900 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Đã kích hoạt Combo Phụ kiện AI: giảm thêm {formatVnd(bundleDiscount)}!
                  </p>
                  <p className="text-[11.5px] text-emerald-800 mt-0.5">
                    {bundleSavings.matchedAccessories
                      .map((m) => `${m.productName.split("|")[0].trim()} (-${formatVnd(m.discount)})`)
                      .join(" · ")}
                  </p>
                </div>
              </div>
            )}

            {/* Trade-in Active Card */}
            {tradeInSession && (
              <div className="rounded-[12px] bg-white border border-[#f3b0b7] p-3.5 text-[12.5px] flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#d70018]">
                    Trợ giá Thu cũ AI ({tradeInSession.deviceName} · {tradeInSession.storage}):{" "}
                    {appliedTradeInCredit > 0
                      ? `-${formatVnd(appliedTradeInCredit)}`
                      : "Chưa đủ ĐK (cần máy từ 3TR)"}
                  </p>
                  <p className="text-[11.5px] text-zinc-500 mt-0.5">
                    {tradeInSession.aiGrade} · Chốt kiểm tra nhanh 5 phút tại cửa hàng
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTradeInSession(null)}
                  className="text-[12px] text-[#d70018] font-semibold hover:underline shrink-0 cursor-pointer"
                >
                  Bỏ trợ giá
                </button>
              </div>
            )}
          </div>
  );
}
