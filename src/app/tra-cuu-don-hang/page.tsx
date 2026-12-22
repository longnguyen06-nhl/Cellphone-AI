"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, PackageSearch, Search, XCircle } from "lucide-react";
import type { OrderRecord, OrderStatus } from "@/types";
import { formatVnd } from "@/lib/format";
import { useApp } from "@/components/AppProvider";

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Chờ xác nhận", cls: "bg-amber-100 text-amber-800" },
  CONFIRMED: { label: "Đã xác nhận", cls: "bg-blue-100 text-blue-800" },
  SHIPPING: { label: "Đang giao 2H", cls: "bg-purple-100 text-purple-800" },
  DELIVERED: { label: "Đã giao thành công", cls: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "Đã hủy", cls: "bg-red-100 text-red-800" },
};

const TIMELINE_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "PENDING", label: "Đặt hàng" },
  { key: "CONFIRMED", label: "Xác nhận" },
  { key: "SHIPPING", label: "Đang giao" },
  { key: "DELIVERED", label: "Hoàn tất" },
];

function formatPaymentLabel(method: string, status: string): string {
  const m =
    method === "VNPAY_QR"
      ? "VNPAY / VietQR"
      : method === "MOMO_QR"
      ? "Ví MoMo / VietQR"
      : method === "INSTALLMENT"
      ? "Trả góp 0%"
      : "Thanh toán COD";
  const s = status === "PAID" ? "Đã thanh toán" : status === "FAILED" ? "Thất bại" : "Chờ thanh toán";
  return `${m} · ${s}`;
}

function OrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, authLoading } = useApp();
  const urlQ = searchParams.get("q") || "";
  const [query, setQuery] = useState(urlQ);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [searchedOnce, setSearchedOnce] = useState(false);

  const loadOrders = async (qStr = query) => {
    const clean = qStr.trim();
    if (!clean && !user) {
      setOrders([]);
      setSearchedOnce(false);
      setErrorMsg("");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setSearchedOnce(true);
    try {
      const sp = new URLSearchParams();
      if (clean) sp.set("q", clean);
      else if (user && user.role !== "ADMIN") sp.set("mine", "true");

      const res = await fetch(`/api/orders?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        setErrorMsg("Không thể tải dữ liệu đơn hàng lúc này — vui lòng thử lại.");
        setOrders([]);
        return;
      }
      const data = await res.json();
      setOrders((data.orders || []).slice(0, 20));
    } catch {
      setErrorMsg("Lỗi kết nối khi tra cứu đơn hàng — vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuery(urlQ);
    if (authLoading) return;
    if (urlQ || user) {
      void loadOrders(urlQ);
    } else {
      setOrders([]);
      setSearchedOnce(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ, user, authLoading]);

  return (
    <div className="cps-container py-5 space-y-5 max-w-4xl">
      <div className="bg-white rounded-2xl border border-zinc-200 cps-card-shadow p-5 space-y-3">
        <h1 className="text-xl font-black text-zinc-900 flex items-center gap-2">
          <PackageSearch className="w-6 h-6 text-[#d70018]" />
          <span>Tra cứu & Theo dõi đơn hàng CellphoneS</span>
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = query.trim();
            router.replace(clean ? `/tra-cuu-don-hang?q=${encodeURIComponent(clean)}` : "/tra-cuu-don-hang");
            void loadOrders(clean);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập đúng mã đơn (VD: CPS-202612-1042) hoặc SĐT 10 số (VD: 0988123456)"
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-zinc-300 text-xs sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 h-10 rounded-xl cps-cta-gradient text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            Tra cứu
          </button>
        </form>
        {!user && (
          <p className="text-[11px] text-zinc-500">
            Để bảo vệ thông tin cá nhân, khách chưa đăng nhập vui lòng nhập chính xác <strong>mã đơn hàng</strong> hoặc <strong>số điện thoại</strong>. Hoặc đăng nhập Smember để xem toàn bộ lịch sử đơn của bạn.
          </p>
        )}
      </div>

      {loading || authLoading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#d70018]" />
        </div>
      ) : errorMsg ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-xs text-red-700 font-semibold">
          {errorMsg}
        </div>
      ) : !searchedOnce && !user ? (
        <div className="bg-[#f7f7f8] rounded-2xl border border-zinc-200 p-10 text-center space-y-2 text-xs text-zinc-600">
          <PackageSearch className="w-10 h-10 text-[#d70018] mx-auto" />
          <p className="font-bold text-zinc-800 text-sm">
            Nhập mã đơn hàng hoặc số điện thoại để theo dõi tiến trình giao hàng 2H
          </p>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#f7f7f8] rounded-2xl p-10 text-center text-xs text-zinc-500">
          Không tìm thấy đơn hàng nào khớp thông tin tra cứu.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((ord) => {
            const st = STATUS_STYLE[ord.orderStatus] || STATUS_STYLE.PENDING;
            const activeStepIdx = TIMELINE_STEPS.findIndex((s) => s.key === ord.orderStatus);
            const hasDiscounts =
              ord.smemberDiscount > 0 || ord.voucherDiscount > 0 || ord.tradeInCredit > 0;
            return (
              <div key={ord.id} className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-sm text-[#d70018]">{ord.orderCode}</span>
                    <span className="text-zinc-400">
                      • {new Date(ord.createdAt).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        ord.paymentStatus === "PAID"
                          ? "bg-emerald-50 text-emerald-700"
                          : ord.paymentStatus === "FAILED"
                          ? "bg-red-50 text-red-700"
                          : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {formatPaymentLabel(ord.paymentMethod, ord.paymentStatus)}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full font-bold ${st.cls}`}>{st.label}</span>
                  </div>
                </div>

                {/* Order Status Timeline / Cancelled Banner */}
                {ord.orderStatus === "CANCELLED" ? (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-red-800 flex items-center gap-2 font-semibold">
                    <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>Đơn hàng đã được hủy — tồn kho sản phẩm đã được hoàn lại hệ thống.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5 py-1">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const done = activeStepIdx >= idx;
                      return (
                        <div key={step.key} className="flex flex-col items-center gap-1 text-center">
                          <div className="w-full flex items-center">
                            <div
                              className={`h-1 flex-1 rounded-full ${
                                idx === 0 ? "opacity-0" : done ? "bg-emerald-500" : "bg-zinc-200"
                              }`}
                            />
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                done
                                  ? "bg-emerald-500 text-white"
                                  : "bg-zinc-200 text-zinc-500"
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </span>
                            <div
                              className={`h-1 flex-1 rounded-full ${
                                idx === TIMELINE_STEPS.length - 1
                                  ? "opacity-0"
                                  : activeStepIdx > idx
                                  ? "bg-emerald-500"
                                  : "bg-zinc-200"
                              }`}
                            />
                          </div>
                          <span
                            className={`text-[10.5px] font-bold ${
                              done ? "text-emerald-700" : "text-zinc-400"
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-1.5">
                  {ord.items.map((it) => (
                    <div key={it.id} className="space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-zinc-800">
                          {it.productName} ({it.variantLabel}) × {it.quantity}
                        </span>
                        <span className="font-bold text-zinc-900 shrink-0">
                          {formatVnd(it.unitPrice * it.quantity)}
                        </span>
                      </div>
                      {it.warrantyPackage && (
                        <div className="flex justify-between gap-2 text-[11px] text-[#d70018] pl-2">
                          <span>🛡 {it.warrantyPackage.title}</span>
                          <span className="font-semibold shrink-0">
                            +{formatVnd(it.warrantyPackage.price * it.quantity)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {(ord.orderNote || ord.companyInvoice || (ord.activatedImeis && ord.activatedImeis.length > 0)) && (
                  <div className="bg-blue-50/60 border border-blue-100 rounded-xl px-3 py-2 space-y-1 text-[11px] text-zinc-700">
                    {ord.orderNote && (
                      <p>
                        <strong>Ghi chú:</strong> {ord.orderNote}
                      </p>
                    )}
                    {ord.companyInvoice && (
                      <p>
                        <strong>Hóa đơn VAT công ty:</strong> {ord.companyInvoice.companyName} (MST:{" "}
                        {ord.companyInvoice.taxId})
                      </p>
                    )}
                    {ord.activatedImeis && ord.activatedImeis.length > 0 && (
                      <p className="text-emerald-800 font-semibold">
                        ✓ Bảo hành điện tử đã kích hoạt — IMEI:{" "}
                        <span className="font-mono">{ord.activatedImeis.join(", ")}</span>{" "}
                        <Link
                          href={`/bao-hanh?q=${encodeURIComponent(ord.activatedImeis[0])}`}
                          className="text-[#2570eb] underline ml-1"
                        >
                          Xem phiếu bảo hành
                        </Link>
                      </p>
                    )}
                  </div>
                )}

                {(hasDiscounts || (ord.bundleDiscount ?? 0) > 0) && (
                  <div className="bg-[#f7f7f8] rounded-xl px-3 py-2 space-y-0.5 text-[11px]">
                    {(ord.bundleDiscount ?? 0) > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Ưu đãi Combo Phụ kiện AI</span>
                        <span>- {formatVnd(ord.bundleDiscount!)}</span>
                      </div>
                    )}
                    {ord.smemberDiscount > 0 && (
                      <div className="flex justify-between text-[#2563eb]">
                        <span>Ưu đãi Smember</span>
                        <span>- {formatVnd(ord.smemberDiscount)}</span>
                      </div>
                    )}
                    {ord.voucherDiscount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Mã giảm giá {ord.voucherCode ? `(${ord.voucherCode})` : ""}</span>
                        <span>- {formatVnd(ord.voucherDiscount)}</span>
                      </div>
                    )}
                    {ord.tradeInCredit > 0 && (
                      <div className="flex justify-between text-[#d70018]">
                        <span>Trợ giá Thu cũ đổi mới</span>
                        <span>- {formatVnd(ord.tradeInCredit)}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-zinc-600">
                  <span>
                    Người nhận: <strong>{ord.customerName}</strong> ({ord.customerPhone}) —{" "}
                    {ord.shippingAddress}
                  </span>
                  <span className="text-sm font-black text-[#c40016]">
                    Tổng: {formatVnd(ord.totalAmount)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="cps-container py-16 text-center text-sm">Đang tải đơn hàng...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
