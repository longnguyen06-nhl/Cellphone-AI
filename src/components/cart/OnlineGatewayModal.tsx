"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { OrderRecord } from "@/types";
import { formatVnd } from "@/lib/format";
import type { GatewaySession } from "./types";

interface OnlineGatewayModalProps {
  pendingOrder: OrderRecord | null;
  gateway: GatewaySession | null;
  secondsLeft: number;
  copiedField: string | null;
  confirming: boolean;
  onCopyText: (key: string, value: string, label: string) => Promise<void>;
  onClose: () => void;
  onSimulatePaid: () => Promise<void>;
}

export function OnlineGatewayModal({
  pendingOrder,
  gateway,
  secondsLeft,
  copiedField,
  confirming,
  onCopyText,
  onClose,
  onSimulatePaid,
}: OnlineGatewayModalProps) {
  if (!pendingOrder || !gateway) return null;

  const copyText = onCopyText;
  const simulateWebhookPaid = onSimulatePaid;

  return (
        <div className="fixed inset-0 z-[1300] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[20px] w-full max-w-md max-h-[92vh] overflow-y-auto p-5 text-center space-y-3 shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-[#d70018] font-black text-base">
              <QrCode className="w-5 h-5" />
              <span>
                {gateway.paymentMethod === "MOMO_QR"
                  ? gateway.momo?.payUrl
                    ? "Thanh toán Ví MoMo / VietQR 24/7"
                    : "Chuyển khoản nhanh VietQR (NAPAS 24/7)"
                  : gateway.payos?.checkoutUrl
                  ? "Thanh toán PayOS / VNPAY / VietQR"
                  : "Thanh toán VietQR Chuẩn Ngân Hàng / VNPay"}
              </span>
            </div>

            <div className="rounded-[12px] bg-[#ebf3fe] border border-[#bfd7fe] p-2.5 text-xs text-[#1e478a] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${secondsLeft > 0 ? "animate-spin" : ""}`}
                />
                <span className="truncate">
                  {secondsLeft > 0
                    ? `Đang lắng nghe tự động mã ${gateway.orderCode}...`
                    : "Phiên chờ 15 phút đã hết hạn — vui lòng tạo lại"}
                </span>
              </div>
              <span className="shrink-0 font-mono font-bold inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded-full text-[11px]">
                <Clock className="w-3 h-3" />
                {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:
                {String(secondsLeft % 60).padStart(2, "0")}
              </span>
            </div>

            {!gateway.vietQr.isCustomAccount && (
              <div className="rounded-[10px] bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 text-left flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Tài khoản mẫu Demo:</strong> Không chuyển tiền thật trước khi thay{" "}
                  <code>VIETQR_BANK_ID</code> &amp; <code>VIETQR_ACCOUNT_NO</code> bằng STK thật của bạn trong <code>.env</code>.
                </span>
              </div>
            )}

            <div className="mx-auto w-52 rounded-[14px] border-2 border-[#d70018] bg-white p-2 shadow-sm">
              <img
                src={gateway.vietQr.qrImageUrl}
                alt={`VietQR ${gateway.orderCode}`}
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain rounded-[8px]"
              />
            </div>

            <div className="bg-[#f7f7f8] rounded-[12px] p-3 text-left text-xs space-y-1.5 border border-zinc-200">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Ngân hàng:</span>
                <strong>{gateway.vietQr.bankId}</strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-zinc-500">Số tài khoản:</span>
                <div className="flex items-center gap-1.5">
                  <strong className="font-mono">{gateway.vietQr.accountNo}</strong>
                  <button
                    type="button"
                    onClick={() => void copyText("acc", gateway.vietQr.accountNo, "Số tài khoản")}
                    className="px-1.5 py-0.5 rounded-[4px] bg-white border border-zinc-300 hover:border-[#2570eb] text-[#2570eb] text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    {copiedField === "acc" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === "acc" ? "Đã copy" : "Copy"}</span>
                  </button>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Chủ tài khoản:</span>
                <strong>{gateway.vietQr.accountName}</strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-zinc-500">Nội dung CK:</span>
                <div className="flex items-center gap-1.5">
                  <strong className="font-mono text-[#d70018]">THANHTOAN {gateway.orderCode}</strong>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText("memo", `THANHTOAN ${gateway.orderCode}`, "Nội dung chuyển khoản")
                    }
                    className="px-1.5 py-0.5 rounded-[4px] bg-white border border-zinc-300 hover:border-[#2570eb] text-[#2570eb] text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    {copiedField === "memo" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === "memo" ? "Đã copy" : "Copy"}</span>
                  </button>
                </div>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-zinc-200">
                <span className="text-zinc-600 font-bold">Số tiền:</span>
                <strong className="text-sm font-black text-[#c40016]">{formatVnd(gateway.amount)}</strong>
              </div>
            </div>

            {(gateway.payos?.checkoutUrl || gateway.vnpayUrl || gateway.momo?.payUrl) ? (
              <div className="space-y-2">
                {gateway.payos?.checkoutUrl && (
                  <a
                    href={gateway.payos.checkoutUrl}
                    className="w-full py-2.5 px-4 rounded-[8px] bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Mở trang thanh toán PayOS (QR Động)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {gateway.vnpayUrl && (
                  <a
                    href={gateway.vnpayUrl}
                    className="w-full py-2.5 px-4 rounded-[8px] bg-[#2570eb] hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Thanh toán qua cổng VNPAY (ATM / Visa / QR)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {gateway.momo?.payUrl && (
                  <a
                    href={gateway.momo.payUrl}
                    className="w-full py-2.5 px-4 rounded-[8px] bg-[#a50064] hover:bg-[#8a0053] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Mở Ví MoMo thanh toán ngay</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500 flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Hỗ trợ quét QR từ mọi App Ngân hàng VN &amp; tự xác nhận qua Webhook SePay / PayOS / VNPay / MoMo
                </span>
              </p>
            )}

            {(gateway.payosError || gateway.momoError) && (
              <div className="rounded-[8px] bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] text-amber-900 text-left">
                {gateway.payosError && <p>PayOS: {gateway.payosError}</p>}
                {gateway.momoError && <p>MoMo: {gateway.momoError}</p>}
                <p className="text-zinc-600 mt-0.5">
                  Bạn vẫn có thể quét mã VietQR NAPAS 24/7 phía trên để thanh toán ngay.
                </p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                }}
                className="flex-1 py-2.5 rounded-[8px] border border-zinc-300 text-xs font-bold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
              >
                Đóng tạm
              </button>
              {gateway.demoConfirmEnabled !== false && (
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void simulateWebhookPaid()}
                  className="flex-1 py-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {confirming && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Giả lập Webhook Đã nhận tiền</span>
                </button>
              )}
            </div>
          </div>
        </div>
  );
}
