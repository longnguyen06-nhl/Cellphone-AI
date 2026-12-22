"use client";

import React, { useRef, useState } from "react";
import { Bot, CheckCircle2, Search, ShieldCheck, Wrench } from "lucide-react";
import type { WarrantyRecord } from "@/types";
import { useApp } from "@/components/AppProvider";

const STATUS_BADGE: Record<WarrantyRecord["status"], { label: string; cls: string }> = {
  ACTIVE: { label: "✓ Còn hạn bảo hành", cls: "bg-emerald-100 text-emerald-800" },
  IN_REPAIR: { label: "Đang bảo hành / Sửa chữa tại CareS", cls: "bg-amber-100 text-amber-800" },
  EXPIRED: { label: "Hết hạn bảo hành hãng", cls: "bg-zinc-200 text-zinc-700" },
};

export default function WarrantyPage() {
  const { openAiWithPrompt } = useApp();
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<WarrantyRecord[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const searchWarranty = async (q = query) => {
    const clean = q.trim();
    if (clean.length < 8) {
      setErrorMsg("Vui lòng nhập đầy đủ số IMEI (15 chữ số), Serial hoặc Số điện thoại (từ 8 ký tự).");
      setRecords([]);
      setHasSearched(true);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setErrorMsg("");
    setHasSearched(true);
    try {
      const res = await fetch(`/api/warranty?q=${encodeURIComponent(clean)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        setErrorMsg("Không thể tra cứu hệ thống bảo hành lúc này — vui lòng thử lại.");
        setRecords([]);
        return;
      }
      const data = await res.json();
      if (!controller.signal.aborted) {
        setRecords(data.records || []);
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setErrorMsg("Lỗi kết nối khi tra cứu bảo hành — vui lòng thử lại.");
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="cps-container py-5 max-w-4xl space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-[#071011] to-[#1e478a] text-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#FFFDBC]" />
              <span>Tra Cứu Bảo Hành IMEI & Trợ Lý Kỹ Thuật AI</span>
            </h1>
            <p className="text-xs text-blue-100 mt-1">
              Kiểm tra thời hạn bảo hành chính hãng CareS / Điện Thoại Vui và chẩn đoán sự cố thiết bị bằng AI
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openAiWithPrompt(
                "Máy của mình gần đây sạc hơi chậm và ấm mặt lưng, hướng dẫn kiểm tra nguyên nhân và điều kiện bảo hành"
              )
            }
            className="px-3.5 py-2 rounded-xl bg-[#d70018] hover:bg-[#990011] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Bot className="w-4 h-4 text-[#FFFDBC]" /> Chẩn đoán lỗi cùng S-Ant AI
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void searchWarranty(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập số IMEI / Serial hoặc Số điện thoại mua hàng..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-white text-zinc-900 text-xs sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 h-10 rounded-xl bg-[#FFFDBC] text-zinc-900 text-xs font-black hover:bg-amber-200 cursor-pointer disabled:opacity-60"
          >
            Kiểm tra
          </button>
        </form>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className="text-blue-200">IMEI mẫu test nhanh:</span>
          {["358912091234561", "352910089876543", "356781020001122"].map((imei) => (
            <button
              key={imei}
              type="button"
              onClick={() => {
                setQuery(imei);
                void searchWarranty(imei);
              }}
              className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 font-mono cursor-pointer"
            >
              {imei}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-center text-xs text-zinc-500 py-8">Đang tra cứu hệ thống bảo hành...</p>
      ) : errorMsg ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-xs text-red-700 font-semibold">
          {errorMsg}
        </div>
      ) : !hasSearched ? (
        <div className="bg-[#f7f7f8] rounded-2xl border border-zinc-200 p-10 text-center space-y-2 text-xs text-zinc-600">
          <ShieldCheck className="w-10 h-10 text-[#2563eb] mx-auto" />
          <p className="font-bold text-zinc-800 text-sm">
            Nhập số IMEI / Serial hoặc chọn 1 IMEI mẫu phía trên để tra cứu
          </p>
          <p>
            Thông tin bảo hành được bảo mật riêng tư — chỉ hiển thị đúng thiết bị khớp mã IMEI/SĐT của bạn.
          </p>
        </div>
      ) : records.length === 0 ? (
        <div className="bg-[#f7f7f8] rounded-2xl p-10 text-center text-xs text-zinc-500">
          Không tìm thấy phiếu bảo hành nào khớp IMEI / Serial / số điện thoại vừa nhập.
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((w) => {
            const st = STATUS_BADGE[w.status] || STATUS_BADGE.EXPIRED;
            return (
              <div key={w.id} className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
                  <div>
                    <h2 className="text-sm font-extrabold text-zinc-900">{w.productName}</h2>
                    <p className="text-zinc-500">
                      {w.variantLabel} • IMEI: <strong className="font-mono text-zinc-900">{w.imei}</strong>
                      {w.serialNumber && (
                        <>
                          {" "}
                          • Serial: <strong className="font-mono text-zinc-900">{w.serialNumber}</strong>
                        </>
                      )}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full font-extrabold text-[11px] ${st.cls}`}>
                    {st.label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#f7f7f8] p-3 rounded-xl">
                  <div>
                    <span className="text-zinc-500 block">Chủ sở hữu</span>
                    <strong>
                      {w.customerName} ({w.customerPhone})
                    </strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Ngày mua</span>
                    <strong>{new Date(w.purchaseDate).toLocaleDateString("vi-VN")}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Hết hạn bảo hành</span>
                    <strong className="text-[#d70018]">
                      {new Date(w.warrantyExpiry).toLocaleDateString("vi-VN")}
                    </strong>
                  </div>
                </div>

                {w.repairHistory.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-bold text-zinc-800 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-[#d70018]" /> Lịch sử tiếp nhận CareS / Điện Thoại Vui:
                    </p>
                    {w.repairHistory.map((h, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 flex items-start gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-zinc-900">
                            {h.date} — {h.center}
                          </p>
                          <p className="text-zinc-700">
                            {h.issue} → <strong>{h.resolution}</strong>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
