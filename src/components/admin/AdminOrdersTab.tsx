"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, RefreshCw, Search, X } from "lucide-react";
import type { OrderRecord, OrderStatus, PaymentStatus } from "@/types";
import { formatVnd } from "@/lib/format";
import {
  ALLOWED_STATUS_TRANSITIONS,
  ORDER_STATUS_LABELS,
  ORDERS_PER_PAGE,
  PAYMENT_METHOD_LABELS,
  type NotifyFn,
} from "./types";

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  onDataChanged: (invalidateAnalytics?: boolean) => Promise<void>;
  notify: NotifyFn;
}

export function AdminOrdersTab({ orders, onDataChanged, notify }: AdminOrdersTabProps) {
  const [orderQuery, setOrderQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [orderPage, setOrderPage] = useState(1);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      if (orderStatusFilter !== "ALL" && ord.orderStatus !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        ord.orderCode.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q) ||
        ord.items.some((it) => it.productName.toLowerCase().includes(q))
      );
    });
  }, [orders, orderQuery, orderStatusFilter]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
  const safeOrderPage = Math.min(orderPage, totalOrderPages);
  const pagedOrders = useMemo(
    () => filteredOrders.slice((safeOrderPage - 1) * ORDERS_PER_PAGE, safeOrderPage * ORDERS_PER_PAGE),
    [filteredOrders, safeOrderPage]
  );

  const loadCoreData = () => onDataChanged(false);

  const handleUpdateOrder = async (
    orderId: string,
    orderStatus: OrderStatus,
    paymentStatus?: PaymentStatus
  ) => {
    if (updatingOrderId) return;
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, orderStatus, ...(paymentStatus ? { paymentStatus } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        notify(
          paymentStatus === "PAID"
            ? "Đã xác nhận thanh toán PAID & tự động cộng điểm Smember + kích hoạt bảo hành!"
            : `Đã cập nhật trạng thái đơn sang ${ORDER_STATUS_LABELS[orderStatus] || orderStatus}`
        );
        if (selectedOrder && selectedOrder.id === orderId && data.order) {
          setSelectedOrder(data.order);
        }
        await onDataChanged(true);
      } else {
        notify(data.error || "Không thể cập nhật đơn hàng", "error");
      }
    } catch {
      notify("Lỗi kết nối khi cập nhật trạng thái đơn hàng", "error");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <>
        <div className="space-y-3">
          {/* Search, Status Filter & Count Toolbar */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderQuery}
                  onChange={(e) => {
                    setOrderQuery(e.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="Tìm mã đơn, SĐT, tên khách, sản phẩm..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-zinc-300 bg-white text-xs"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => {
                  setOrderStatusFilter(e.target.value as OrderStatus | "ALL");
                  setOrderPage(1);
                }}
                className="h-9 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
              >
                <option value="ALL">Tất cả trạng thái ({orders.length})</option>
                <option value="PENDING">Chờ xác nhận</option>
                <option value="CONFIRMED">Đã xác nhận</option>
                <option value="SHIPPING">Đang giao hàng</option>
                <option value="DELIVERED">Đã giao thành công</option>
                <option value="CANCELLED">Đã hủy</option>
              </select>
            </div>
            <div className="flex items-center gap-2 text-zinc-600 font-semibold">
              <span>
                Hiển thị <strong>{pagedOrders.length}</strong> / <strong>{filteredOrders.length}</strong> đơn
                {filteredOrders.length !== orders.length ? ` (tổng ${orders.length})` : ""}
              </span>
              <button
                type="button"
                onClick={() => void loadCoreData()}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white hover:border-[#d70018] hover:text-[#d70018] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Làm mới
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#f7f7f8] border-b border-zinc-200 text-left">
                  <th className="p-3 font-extrabold">Mã đơn</th>
                  <th className="p-3 font-extrabold">Khách hàng</th>
                  <th className="p-3 font-extrabold">Sản phẩm</th>
                  <th className="p-3 font-extrabold">Tổng tiền</th>
                  <th className="p-3 font-extrabold">Thanh toán</th>
                  <th className="p-3 font-extrabold">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {pagedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-zinc-500">
                      Không tìm thấy đơn hàng nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  pagedOrders.map((ord) => {
                    const allowedNext = ALLOWED_STATUS_TRANSITIONS[ord.orderStatus] || [ord.orderStatus];
                    const isTerminal = allowedNext.length <= 1;
                    const extraItems = Math.max(0, ord.items.length - 1);
                    const payBadgeCls =
                      ord.paymentStatus === "PAID"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : ord.paymentStatus === "FAILED"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-amber-50 text-amber-800 border-amber-200";
                    const payStatusText =
                      ord.paymentStatus === "PAID"
                        ? "Đã thanh toán"
                        : ord.paymentStatus === "FAILED"
                        ? "Thất bại"
                        : "Chưa thanh toán";

                    return (
                      <tr key={ord.id} className="border-b border-zinc-100 hover:bg-zinc-50/70">
                        <td className="p-3 font-black text-[#d70018] whitespace-nowrap">{ord.orderCode}</td>
                        <td className="p-3">
                          <div className="font-bold text-zinc-900">{ord.customerName}</div>
                          <div className="text-zinc-500">{ord.customerPhone}</div>
                        </td>
                        <td className="p-3 max-w-[280px]">
                          <div className="truncate font-medium text-zinc-800">
                            {ord.items[0]?.productName || "—"}
                          </div>
                          {extraItems > 0 && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-[#2570eb] text-[10px] font-bold">
                              +{extraItems} sp khác
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-black whitespace-nowrap">{formatVnd(ord.totalAmount)}</td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="font-semibold text-zinc-800">
                            {PAYMENT_METHOD_LABELS[ord.paymentMethod] || ord.paymentMethod}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${payBadgeCls}`}>
                              {payStatusText}
                            </span>
                            {ord.paymentStatus !== "PAID" && ord.orderStatus !== "CANCELLED" && (
                              <button
                                type="button"
                                disabled={updatingOrderId === ord.id}
                                onClick={() =>
                                  void handleUpdateOrder(
                                    ord.id,
                                    ord.orderStatus === "PENDING" ? "CONFIRMED" : ord.orderStatus,
                                    "PAID"
                                  )
                                }
                                className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                title="Xác nhận đã thu tiền & kích hoạt bảo hành"
                              >
                                Thu tiền ✓
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={ord.orderStatus}
                              disabled={isTerminal || updatingOrderId === ord.id}
                              title={
                                isTerminal
                                  ? `Đơn ở trạng thái cuối (${ORDER_STATUS_LABELS[ord.orderStatus]}) — đã khóa chuyển trạng thái`
                                  : "Chọn trạng thái tiếp theo"
                              }
                              onChange={(e) => void handleUpdateOrder(ord.id, e.target.value as OrderStatus)}
                              className="h-8 px-2 rounded-lg border border-zinc-300 bg-white font-bold disabled:bg-zinc-100 disabled:text-zinc-500 disabled:cursor-not-allowed"
                            >
                              {allowedNext.map((st) => (
                                <option key={st} value={st}>
                                  {ORDER_STATUS_LABELS[st] || st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(ord)}
                              className="p-1.5 rounded-lg border border-zinc-200 hover:border-[#2570eb] text-zinc-600 hover:text-[#2570eb] cursor-pointer"
                              title="Xem chi tiết đơn hàng, ghi chú, VAT & IMEI"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalOrderPages > 1 && (
            <div className="flex items-center justify-between bg-white rounded-2xl border border-zinc-200 px-4 py-2.5 text-xs">
              <span className="text-zinc-600">
                Trang <strong>{safeOrderPage}</strong> / <strong>{totalOrderPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeOrderPage <= 1}
                  onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white hover:border-[#d70018] disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Trước
                </button>
                <button
                  type="button"
                  disabled={safeOrderPage >= totalOrderPages}
                  onClick={() => setOrderPage((p) => Math.min(totalOrderPages, p + 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white hover:border-[#d70018] disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  Sau <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-[1300] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-3.5 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <div>
                <h3 className="text-sm font-black text-[#d70018]">{selectedOrder.orderCode}</h3>
                <p className="text-[11px] text-zinc-500">
                  {new Date(selectedOrder.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-7 h-7 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#f7f7f8] rounded-xl p-3 space-y-1.5">
              <p><strong>Khách hàng:</strong> {selectedOrder.customerName} ({selectedOrder.customerPhone})</p>
              {selectedOrder.customerEmail && <p><strong>Email:</strong> {selectedOrder.customerEmail}</p>}
              <p><strong>Địa chỉ / Nhận hàng:</strong> {selectedOrder.shippingAddress}</p>
              {selectedOrder.orderNote && <p><strong>Ghi chú:</strong> {selectedOrder.orderNote}</p>}
              {selectedOrder.companyInvoice && (
                <p className="text-[#2570eb]">
                  <strong>Hóa đơn VAT công ty:</strong> {selectedOrder.companyInvoice.companyName} — MST:{" "}
                  {selectedOrder.companyInvoice.taxId}
                  {selectedOrder.companyInvoice.companyAddress
                    ? ` (${selectedOrder.companyInvoice.companyAddress})`
                    : ""}
                </p>
              )}
              {selectedOrder.activatedImeis && selectedOrder.activatedImeis.length > 0 && (
                <p className="text-emerald-700 font-semibold">
                  <strong>Bảo hành điện tử IMEI:</strong>{" "}
                  <span className="font-mono">{selectedOrder.activatedImeis.join(", ")}</span>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-extrabold text-zinc-900">Danh sách sản phẩm ({selectedOrder.items.length})</p>
              {selectedOrder.items.map((it) => (
                <div key={it.id} className="p-2.5 rounded-xl border border-zinc-200 space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold text-zinc-900">
                      {it.productName} ({it.variantLabel}) × {it.quantity}
                    </span>
                    <span className="font-black text-[#c40016] shrink-0">
                      {formatVnd(it.unitPrice * it.quantity)}
                    </span>
                  </div>
                  {it.warrantyPackage && (
                    <div className="flex justify-between text-[11px] text-[#d70018]">
                      <span>🛡 {it.warrantyPackage.title}</span>
                      <span className="font-bold">+{formatVnd(it.warrantyPackage.price * it.quantity)}</span>
                    </div>
                  )}
                  {it.imei && (
                    <p className="text-[10.5px] font-mono text-zinc-500">IMEI: {it.imei}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-zinc-200 pt-2.5 space-y-1">
              <div className="flex justify-between">
                <span className="text-zinc-500">Tạm tính (gồm gói BH nếu có)</span>
                <span className="font-bold">{formatVnd(selectedOrder.subtotal)}</span>
              </div>
              {(selectedOrder.bundleDiscount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Combo Phụ kiện AI</span>
                  <span>-{formatVnd(selectedOrder.bundleDiscount!)}</span>
                </div>
              )}
              {selectedOrder.smemberDiscount > 0 && (
                <div className="flex justify-between text-[#2570eb]">
                  <span>Chiết khấu Smember</span>
                  <span>-{formatVnd(selectedOrder.smemberDiscount)}</span>
                </div>
              )}
              {selectedOrder.voucherDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Voucher {selectedOrder.voucherCode ? `(${selectedOrder.voucherCode})` : ""}</span>
                  <span>-{formatVnd(selectedOrder.voucherDiscount)}</span>
                </div>
              )}
              {selectedOrder.tradeInCredit > 0 && (
                <div className="flex justify-between text-[#d70018]">
                  <span>Trợ giá Thu cũ AI</span>
                  <span>-{formatVnd(selectedOrder.tradeInCredit)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black pt-1.5 border-t border-zinc-200">
                <span>Tổng thanh toán</span>
                <span className="text-[#c40016]">{formatVnd(selectedOrder.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
