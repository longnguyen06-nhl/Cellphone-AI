"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { OrderRecord } from "@/types";
import { formatVnd } from "@/lib/format";

interface OrderSuccessViewProps {
  createdOrder: OrderRecord;
  onTrackOrder: (orderCode: string) => void;
}

export function OrderSuccessView({ createdOrder, onTrackOrder }: OrderSuccessViewProps) {
  return (
      <div className="max-w-[640px] mx-auto px-3 py-8">
        <div className="bg-white rounded-[16px] border border-[#e5e7eb] shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div>
            <h1 className="text-[20px] font-extrabold text-zinc-900">Đặt hàng thành công!</h1>
            <p className="text-[13px] text-zinc-600 mt-1">
              Cảm ơn bạn đã mua sắm tại CellphoneS. Mã đơn hàng của bạn là{" "}
              <strong className="text-[#d70018] text-[14px]">{createdOrder.orderCode}</strong>
            </p>
          </div>
          <div className="bg-[#f8f9fa] rounded-[12px] border border-[#e5e7eb] p-4 text-left text-[13px] space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Khách hàng</span>
              <span className="font-semibold text-zinc-900 text-right">
                {createdOrder.customerName} ({createdOrder.customerPhone})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Hình thức thanh toán</span>
              <span className="font-semibold text-emerald-700 text-right">
                {createdOrder.paymentMethod} ·{" "}
                {createdOrder.paymentStatus === "PAID" ? "Đã thanh toán" : "Chờ thanh toán"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500">Nhận hàng tại</span>
              <span className="font-semibold text-zinc-900 text-right max-w-[65%]">
                {createdOrder.shippingAddress}
              </span>
            </div>
            {createdOrder.warrantyTotal && createdOrder.warrantyTotal > 0 && (
              <div className="flex justify-between gap-2 text-zinc-700">
                <span>Gói bảo hành mở rộng</span>
                <span className="font-semibold">+{formatVnd(createdOrder.warrantyTotal)}</span>
              </div>
            )}
            {createdOrder.tradeInCredit > 0 && (
              <div className="flex justify-between gap-2 text-[#d70018]">
                <span>Trợ giá Thu cũ AI tạm tính</span>
                <span className="font-bold">-{formatVnd(createdOrder.tradeInCredit)}</span>
              </div>
            )}
            {createdOrder.orderNote && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Ghi chú</span>
                <span className="text-zinc-800 text-right max-w-[65%]">{createdOrder.orderNote}</span>
              </div>
            )}
            {createdOrder.companyInvoice && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Hóa đơn VAT công ty</span>
                <span className="font-semibold text-zinc-900 text-right max-w-[65%]">
                  {createdOrder.companyInvoice.companyName} (MST: {createdOrder.companyInvoice.taxId})
                </span>
              </div>
            )}
            {createdOrder.activatedImeis && createdOrder.activatedImeis.length > 0 && (
              <div className="rounded-[8px] bg-emerald-50 border border-emerald-200 p-2.5 text-[12px] text-emerald-900 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Đã tự động kích hoạt Bảo hành điện tử CellphoneS!
                </p>
                <p>
                  IMEI:{" "}
                  <strong className="font-mono">{createdOrder.activatedImeis.join(", ")}</strong> —{" "}
                  <Link
                    href={`/bao-hanh?q=${encodeURIComponent(createdOrder.activatedImeis[0])}`}
                    className="text-[#2570eb] font-bold hover:underline"
                  >
                    Tra cứu bảo hành ngay
                  </Link>
                </p>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 border-t border-zinc-200">
              <span className="font-bold text-zinc-800">Tổng thanh toán</span>
              <span className="text-[17px] font-extrabold text-[#d70018]">
                {formatVnd(createdOrder.totalAmount)}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Link
              href="/"
              className="h-[44px] rounded-[8px] border border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-[13.5px] font-bold flex items-center justify-center"
            >
              Tiếp tục mua sắm
            </Link>
            <button
              type="button"
              onClick={() =>
                onTrackOrder(createdOrder.orderCode)
              }
              className="h-[44px] rounded-[8px] bg-[#d70018] hover:bg-[#b80014] text-white text-[13.5px] font-bold cursor-pointer"
            >
              Theo dõi đơn hàng
            </button>
          </div>
        </div>
      </div>
  );
}
