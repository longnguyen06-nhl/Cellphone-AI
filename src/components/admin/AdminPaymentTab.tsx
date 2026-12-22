"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import type { OrderRecord } from "@/types";
import { formatVnd } from "@/lib/format";
import type { NotifyFn, PaymentConfigResponse } from "./types";

interface AdminPaymentTabProps {
  paymentConfig: PaymentConfigResponse | null;
  paymentLoading: boolean;
  loadPaymentConfig: () => Promise<void>;
  orders: OrderRecord[];
  onDataChanged: (invalidateAnalytics?: boolean) => Promise<void>;
  notify: NotifyFn;
}

export function AdminPaymentTab({
  paymentConfig,
  paymentLoading,
  loadPaymentConfig,
  orders,
  onDataChanged,
  notify,
}: AdminPaymentTabProps) {
  const [copiedPaymentKey, setCopiedPaymentKey] = useState<string | null>(null);
  const [simOrderCode, setSimOrderCode] = useState("");
  const [simLoading, setSimLoading] = useState(false);

  const unpaidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus !== "PAID" && o.orderStatus !== "CANCELLED"),
    [orders]
  );
  const activeSimCode = useMemo(
    () =>
      unpaidOrders.some((o) => o.orderCode === simOrderCode)
        ? simOrderCode
        : unpaidOrders[0]?.orderCode ?? "",
    [unpaidOrders, simOrderCode]
  );

  const handleCopyPaymentText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPaymentKey(key);
      notify(`Đã sao chép ${label}`);
      setTimeout(() => setCopiedPaymentKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      notify("Không thể sao chép tự động — vui lòng bôi đen URL", "info");
    }
  };

  const handleSimulateAdminWebhook = async () => {
    const targetOrder = unpaidOrders.find((o) => o.orderCode === activeSimCode);
    if (!targetOrder) {
      notify("Hiện không có đơn hàng chưa thanh toán để kiểm thử — hãy đặt 1 đơn ở /gio-hang", "info");
      return;
    }
    setSimLoading(true);
    try {
      const res = await fetch("/api/payment/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: targetOrder.orderCode,
          transferAmount: targetOrder.totalAmount,
          demoConfirm: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể gửi Webhook kiểm thử", "error");
        return;
      }
      notify(`Webhook thành công! Đơn ${targetOrder.orderCode} đã chuyển sang PAID / CONFIRMED.`);
      setSimOrderCode("");
      await onDataChanged(true);
    } catch {
      notify("Lỗi kết nối khi gọi /api/payment/webhook", "error");
    } finally {
      setSimLoading(false);
    }
  };

  return (
        <div className="space-y-4">
          {/* Header Banner */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black text-zinc-900 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#d70018]" />
                  <span>Trung tâm Thanh toán Trực tuyến 4-trong-1 (Plug-and-Play)</span>
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    paymentConfig?.anyLiveGateway
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {paymentConfig
                    ? `${paymentConfig.activeCount}/${paymentConfig.totalCount} Cổng đã gắn API Key`
                    : "Đang kiểm tra .env..."}
                </span>
              </div>
              <p className="text-xs text-zinc-600">
                Toàn bộ hàm ký bảo mật (<code>HMAC-SHA256</code> / <code>HMAC-SHA512</code>), Webhook/IPN và Return URL đã sẵn sàng. Chỉ cần dán API Key vào <code>.env</code> và khởi động lại server — không cần sửa code!
              </p>
              {paymentConfig?.origin && (
                <p className="text-[11px] text-zinc-500 flex items-center gap-1.5 pt-0.5">
                  <Link2 className="w-3.5 h-3.5 text-[#2570eb]" />
                  <span>
                    Callback Origin hiện tại:{" "}
                    <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-semibold">
                      {paymentConfig.origin}
                    </code>{" "}
                    (đặt <code>NEXT_PUBLIC_SITE_URL</code> trong <code>.env</code> khi dùng ngrok/domain thật)
                  </span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void loadPaymentConfig()}
              disabled={paymentLoading}
              className="px-3.5 py-2 rounded-xl border border-zinc-300 hover:border-[#d70018] text-xs font-bold text-zinc-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${paymentLoading ? "animate-spin" : ""}`} />
              <span>Làm mới trạng thái .env</span>
            </button>
          </div>

          {/* 4 Gateway Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(paymentConfig?.gateways || []).map((gw) => {
              const badgeStyle =
                gw.mode === "live"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : gw.mode === "sandbox"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-amber-50 text-amber-800 border-amber-200";
              const badgeLabel =
                gw.mode === "live"
                  ? "Đã kết nối Live"
                  : gw.mode === "sandbox"
                  ? "Đã nối Sandbox"
                  : "Chờ gắn Key (.env)";

              return (
                <div
                  key={gw.id}
                  className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 text-xs flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-black text-sm text-zinc-900 leading-snug">{gw.name}</h3>
                      <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${badgeStyle}`}>
                        {badgeLabel}
                      </span>
                    </div>
                    <p className="text-zinc-600 leading-relaxed">{gw.summary}</p>

                    {/* Required .env variables checklist */}
                    <div className="rounded-xl bg-[#f7f7f8] border border-zinc-200 p-2.5 space-y-1.5">
                      <div className="text-[10.5px] font-extrabold text-zinc-500 uppercase tracking-wide">
                        Biến môi trường (.env)
                      </div>
                      {gw.requiredEnv.map((envItem) => (
                        <div key={envItem.key} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {envItem.set ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full border-2 border-zinc-300 inline-block shrink-0" />
                            )}
                            <code className="font-mono font-bold text-[11px] text-zinc-800 truncate">
                              {envItem.key}
                            </code>
                          </div>
                          <span className="text-[10.5px] text-zinc-500 text-right truncate max-w-[55%]">
                            {envItem.set ? "Đã thiết lập ✓" : envItem.hint}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Copyable Webhook / Return URLs */}
                  <div className="space-y-1.5 pt-2 border-t border-zinc-100">
                    <div className="flex items-center justify-between gap-2 bg-zinc-50 rounded-lg px-2.5 py-1.5 border border-zinc-200">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase">Webhook / IPN URL</div>
                        <div className="font-mono text-[11px] text-zinc-800 truncate">{gw.webhookUrl}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyPaymentText(`wh-${gw.id}`, gw.webhookUrl, `Webhook URL (${gw.name})`)
                        }
                        className="shrink-0 px-2 py-1 rounded-md bg-white border border-zinc-300 hover:border-[#2570eb] text-[#2570eb] text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedPaymentKey === `wh-${gw.id}` ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedPaymentKey === `wh-${gw.id}` ? "Đã copy" : "Copy"}</span>
                      </button>
                    </div>

                    {gw.returnUrl && (
                      <div className="flex items-center justify-between gap-2 bg-zinc-50 rounded-lg px-2.5 py-1.5 border border-zinc-200">
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold text-zinc-500 uppercase">Return URL</div>
                          <div className="font-mono text-[11px] text-zinc-800 truncate">{gw.returnUrl}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyPaymentText(`ret-${gw.id}`, gw.returnUrl!, `Return URL (${gw.name})`)
                          }
                          className="shrink-0 px-2 py-1 rounded-md bg-white border border-zinc-300 hover:border-[#2570eb] text-[#2570eb] text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedPaymentKey === `ret-${gw.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedPaymentKey === `ret-${gw.id}` ? "Đã copy" : "Copy"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Webhook Test Simulator */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center text-xs">
            <div className="lg:col-span-6 space-y-1">
              <h3 className="text-sm font-black text-zinc-900 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-600" />
                <span>Kiểm thử Webhook thanh toán trực tiếp (Admin Test)</span>
              </h3>
              <p className="text-zinc-600">
                Chọn 1 đơn hàng đang chờ thanh toán để bắn thử bản tin <code>POST /api/payment/webhook</code> — đơn sẽ tự động xác nhận <strong>PAID / CONFIRMED</strong> giống hệt luồng SePay / PayOS thật.
              </p>
            </div>
            <div className="lg:col-span-6 flex flex-wrap sm:flex-nowrap items-center gap-2">
              {unpaidOrders.length > 0 ? (
                <>
                  <select
                    value={activeSimCode}
                    onChange={(e) => setSimOrderCode(e.target.value)}
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
                  >
                    {unpaidOrders.map((o) => (
                      <option key={o.id} value={o.orderCode}>
                        {o.orderCode} — {o.customerName} ({formatVnd(o.totalAmount)})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={simLoading}
                    onClick={() => void handleSimulateAdminWebhook()}
                    className="shrink-0 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {simLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    <span>Xác nhận PAID</span>
                  </button>
                </>
              ) : (
                <div className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-600 flex items-center justify-between gap-2">
                  <span>Tất cả đơn hàng hiện đã thanh toán hoặc chưa có đơn mới.</span>
                  <Link
                    href="/gio-hang"
                    className="shrink-0 px-3 py-1 rounded-lg bg-[#d70018] text-white font-bold"
                  >
                    Đặt đơn thử
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
  );
}
