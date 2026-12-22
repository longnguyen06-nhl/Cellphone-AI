"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Headphones,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import type { VoucherRecord } from "@/types";
import { formatVnd } from "@/lib/format";
import type {
  ModerationCampaign,
  ModerationResult,
  ModerationReviewItem,
  NotifyFn,
} from "./types";

interface AdminModerationTabProps {
  modData: ModerationResult | null;
  setModData: React.Dispatch<React.SetStateAction<ModerationResult | null>>;
  allVouchers: VoucherRecord[];
  publishedCodes: string[];
  setPublishedCodes: React.Dispatch<React.SetStateAction<string[]>>;
  onDataChanged: (invalidateAnalytics?: boolean) => Promise<void>;
  notify: NotifyFn;
}

export function AdminModerationTab({
  modData,
  setModData,
  allVouchers,
  publishedCodes,
  setPublishedCodes,
  onDataChanged,
  notify,
}: AdminModerationTabProps) {
  const [modLoading, setModLoading] = useState(false);
  const [modError, setModError] = useState("");
  const [handledCskhIds, setHandledCskhIds] = useState<string[]>(
    () => modData?.cskhHandledIds?.map(String) ?? []
  );
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [publishingCode, setPublishingCode] = useState<string | null>(null);
  const [handlingCskhId, setHandlingCskhId] = useState<string | null>(null);
  const [togglingVoucherId, setTogglingVoucherId] = useState<string | null>(null);
  const [deletingVoucherId, setDeletingVoucherId] = useState<string | null>(null);

  const loadModeration = async () => {
    setModLoading(true);
    setModError("");
    try {
      const res = await fetch("/api/ai/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: "moderation-promo" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Không thể tải danh sách kiểm duyệt";
        setModError(msg);
        notify(msg, "error");
        return;
      }
      setModData(data);
      if (Array.isArray(data.cskhHandledIds)) {
        setHandledCskhIds(data.cskhHandledIds.map((id: unknown) => String(id)));
      }
    } catch {
      setModError("Kết nối tạm gián đoạn khi tải Kiểm duyệt & Promo.");
    } finally {
      setModLoading(false);
    }
  };

  useEffect(() => {
    if (!modData && !modError) {
      void loadModeration();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modData]);

  const handleDeleteReview = async (id: string) => {
    if (deletingReviewId) return;
    setDeletingReviewId(id);
    try {
      const res = await fetch(`/api/reviews?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể gỡ đánh giá lúc này", "error");
        return;
      }
      notify("Đã gỡ bỏ đánh giá spam vi phạm!");
      setModData((prev) => {
        if (!prev) return prev;
        const nextSpam = (prev.spamReviews ?? prev.flaggedReviews).filter((r) => r.id !== id);
        return {
          ...prev,
          totalReviews: Math.max(0, prev.totalReviews - 1),
          flaggedCount: nextSpam.length,
          spamCount: nextSpam.length,
          flaggedReviews: nextSpam,
          spamReviews: nextSpam,
        };
      });
    } catch {
      notify("Lỗi kết nối khi gỡ đánh giá spam", "error");
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleMarkCskhHandled = async (review: ModerationReviewItem) => {
    if (handlingCskhId || handledCskhIds.includes(review.id)) return;
    setHandlingCskhId(review.id);
    try {
      const res = await fetch("/api/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: review.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể lưu trạng thái CSKH lúc này", "error");
        return;
      }
      setHandledCskhIds((prev) => Array.from(new Set([...prev, review.id])));
      notify(`Đã ghi nhận chuyển CSKH liên hệ khách ${review.authorName}!`, "info");
    } catch {
      notify("Lỗi kết nối khi lưu trạng thái CSKH", "error");
    } finally {
      setHandlingCskhId(null);
    }
  };

  const handleToggleVoucher = async (v: VoucherRecord) => {
    if (togglingVoucherId) return;
    setTogglingVoucherId(v.id);
    try {
      const res = await fetch("/api/vouchers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: v.id, active: !v.active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể đổi trạng thái voucher", "error");
        return;
      }
      notify(`Voucher ${v.code} đã chuyển sang ${!v.active ? "Đang hoạt động" : "Tạm ngưng"}`);
      await onDataChanged(false);
    } catch {
      notify("Lỗi kết nối khi cập nhật voucher", "error");
    } finally {
      setTogglingVoucherId(null);
    }
  };

  const handleDeleteVoucher = async (v: VoucherRecord) => {
    if (deletingVoucherId) return;
    if (!window.confirm(`Xóa vĩnh viễn mã voucher "${v.code}"?`)) return;
    setDeletingVoucherId(v.id);
    try {
      const res = await fetch(`/api/vouchers?id=${encodeURIComponent(v.id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể xóa voucher", "error");
        return;
      }
      notify(`Đã xóa mã voucher ${v.code}`);
      await onDataChanged(false);
    } catch {
      notify("Lỗi kết nối khi xóa voucher", "error");
    } finally {
      setDeletingVoucherId(null);
    }
  };

  const handlePublishVoucher = async (camp: ModerationCampaign) => {
    if (publishingCode) return;
    setPublishingCode(camp.code);
    try {
      const res = await fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(camp),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || `Không thể phát hành mã ${camp.code}`, "error");
        return;
      }
      setPublishedCodes((prev) => Array.from(new Set([...prev, camp.code.toUpperCase()])));
      notify(`Đã phát hành mã Voucher "${camp.code}" lên Storefront & Giỏ hàng!`);
      await onDataChanged(false);
    } catch {
      notify(`Lỗi kết nối khi phát hành mã ${camp.code}`, "error");
    } finally {
      setPublishingCode(null);
    }
  };

  const spamList = modData ? modData.spamReviews ?? modData.flaggedReviews : [];
  const lowRatingList = modData?.lowRatingReviews ?? [];

  return (
        <div className="space-y-5">
          {modError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
              <span>{modError}</span>
              <button
                type="button"
                onClick={() => void loadModeration()}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}
          {modLoading || !modData ? (
            !modError && (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#d70018]" />
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Split Spam Violations vs Legitimate 1-2 Star CSKH Reviews */}
              <div className="lg:col-span-7 space-y-4 text-xs">
                {/* Section 1: Spam Violations */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-[#d70018]" />
                      Review Spam / Seeding cần gỡ ({spamList.length}/{modData.totalReviews})
                    </h2>
                    <button
                      type="button"
                      onClick={() => void loadModeration()}
                      disabled={modLoading}
                      className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white hover:border-[#d70018] hover:text-[#d70018] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 ${modLoading ? "animate-spin" : ""}`} />
                      Làm mới
                    </button>
                  </div>
                  {spamList.length === 0 ? (
                    <p className="text-zinc-500 py-4 text-center bg-[#f7f7f8] rounded-xl">
                      ✓ Tuyệt vời! Hiện không có bình luận spam vi phạm nào.
                    </p>
                  ) : (
                    <div className="max-h-[340px] overflow-y-auto space-y-2.5">
                      {spamList.map((r) => (
                        <div key={r.id} className="p-3 rounded-xl bg-red-50/70 border border-red-200 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-zinc-900">
                              {r.authorName} • <span className="text-zinc-500">{r.productName.split("|")[0]}</span>
                            </span>
                            <button
                              type="button"
                              disabled={deletingReviewId === r.id}
                              onClick={() => void handleDeleteReview(r.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#d70018] text-white text-[11px] font-bold hover:bg-[#990011] disabled:opacity-50 cursor-pointer shrink-0"
                            >
                              {deletingReviewId === r.id ? "Đang gỡ..." : "Gỡ bỏ ngay"}
                            </button>
                          </div>
                          <p className="text-zinc-700">{r.comment}</p>
                          <p className="text-[11px] font-bold text-red-700">
                            AI Spam Score ({Math.round((r.aiSpamScore ?? 0) * 100)}%): {r.aiFlagReason || "Dấu hiệu spam / quảng cáo"}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section 2: Legitimate 1-2 Star Customer Care Queue (NO destructive delete!) */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <h2 className="text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                    <Headphones className="w-4 h-4 text-amber-600" />
                    Đánh giá 1–2★ khách thật cần CSKH liên hệ ({lowRatingList.length})
                  </h2>
                  {lowRatingList.length === 0 ? (
                    <p className="text-zinc-500 py-4 text-center bg-[#f7f7f8] rounded-xl">
                      Hiện chưa có phản hồi 1–2★ nào cần CSKH xử lý.
                    </p>
                  ) : (
                    <div className="max-h-[280px] overflow-y-auto space-y-2.5">
                      {lowRatingList.map((r) => {
                        const done = handledCskhIds.includes(r.id);
                        const savingThis = handlingCskhId === r.id;
                        return (
                          <div
                            key={r.id}
                            className={`p-3 rounded-xl border space-y-1.5 ${
                              done ? "bg-emerald-50/60 border-emerald-200" : "bg-amber-50/70 border-amber-200"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-zinc-900">{r.authorName}</span>
                                <span className="text-amber-500 font-bold">{"★".repeat(r.rating)}</span>
                                {r.isVerifiedPurchase && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    ✓ Đã mua hàng
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={done || savingThis}
                                onClick={() => void handleMarkCskhHandled(r)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                                  done
                                    ? "bg-emerald-600 text-white cursor-default"
                                    : "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer disabled:opacity-60"
                                }`}
                              >
                                {done
                                  ? "Đã ghi nhận CSKH ✓"
                                  : savingThis
                                  ? "Đang lưu..."
                                  : "Chuyển CSKH hỗ trợ"}
                              </button>
                            </div>
                            <p className="text-[11px] text-zinc-500">{r.productName.split("|")[0]}</p>
                            <p className="text-zinc-800">{r.comment}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: AI Promo / Voucher Campaigns */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-zinc-200 p-5 space-y-3 text-xs">
                <h2 className="text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-[#2570eb]" /> AI Đề xuất Chiến dịch Promo & Voucher
                </h2>
                <div className="space-y-3">
                  {modData.campaigns.map((c) => {
                    const isPublished = publishedCodes.includes(c.code.toUpperCase());
                    const isPublishing = publishingCode === c.code;
                    return (
                      <div key={c.code} className="p-3.5 rounded-xl bg-[#f7f7f8] border border-zinc-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded bg-[#d70018] text-white font-black font-mono">
                            {c.code}
                          </span>
                          <span className="text-[11px] font-bold text-[#2570eb]">
                            {c.discountType === "FIXED"
                              ? `Giảm ${formatVnd(c.discountValue)}`
                              : `Giảm ${c.discountValue}%${c.maxDiscount ? ` (tối đa ${formatVnd(c.maxDiscount)})` : ""}`}
                          </span>
                        </div>
                        <p className="font-bold text-zinc-900">{c.title}</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-zinc-600">
                          <span>🎯 <strong>Mục tiêu:</strong> {c.targetProduct}</span>
                          <span>🛒 <strong>Đơn tối thiểu:</strong> {formatVnd(c.minOrderAmount)}</span>
                        </div>
                        <p className="text-[11px] text-zinc-600 italic bg-white p-2 rounded-lg border border-zinc-200">
                          “{c.marketingCopy}”
                        </p>
                        <button
                          type="button"
                          disabled={isPublished || isPublishing}
                          onClick={() => void handlePublishVoucher(c)}
                          className={`w-full py-2 rounded-lg font-bold transition ${
                            isPublished
                              ? "bg-emerald-600 text-white cursor-default"
                              : "bg-zinc-900 hover:bg-[#d70018] text-white cursor-pointer disabled:opacity-60"
                          }`}
                        >
                          {isPublished
                            ? `Đã phát hành mã ${c.code} ✓`
                            : isPublishing
                            ? "Đang phát hành..."
                            : `Phát hành Voucher ${c.code} ngay`}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {/* Live Voucher Management Table (Synced with Storefront /gio-hang & PDP!) */}
                <div className="pt-4 mt-4 border-t border-zinc-200 space-y-2.5">
                  <h3 className="text-xs font-extrabold text-zinc-900 uppercase tracking-wide">
                    Voucher toàn hệ thống ({allVouchers.length})
                  </h3>
                  <div className="max-h-[260px] overflow-y-auto space-y-2">
                    {allVouchers.map((v) => (
                      <div
                        key={v.id}
                        className="p-2.5 rounded-xl border border-zinc-200 bg-[#fafafa] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-black text-[#d70018]">{v.code}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                v.active
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-zinc-200 text-zinc-600"
                              }`}
                            >
                              {v.active ? "Đang bật" : "Tạm ngưng"}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-600 truncate">{v.title}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={togglingVoucherId === v.id}
                            onClick={() => void handleToggleVoucher(v)}
                            className="px-2 py-1 rounded-lg border border-zinc-300 bg-white hover:border-[#2570eb] text-[10.5px] font-bold cursor-pointer"
                          >
                            {v.active ? "Tắt" : "Bật"}
                          </button>
                          <button
                            type="button"
                            disabled={deletingVoucherId === v.id}
                            onClick={() => void handleDeleteVoucher(v)}
                            className="p-1 text-zinc-400 hover:text-[#d70018] cursor-pointer"
                            title="Xóa voucher"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
  );
}
