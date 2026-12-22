import { NextResponse } from "next/server";
import {
  isPayosConfigured,
  resolveCpsOrderCodeFromPayos,
  verifyPayosWebhookSignature,
} from "@/lib/payment/gateway";
import { getOrders, updateOrderStatusRecord } from "@/lib/data-store";

/**
 * Official PayOS API v2 Webhook (HMAC-SHA256 verified)
 * Cấu hình tại https://my.payos.vn -> Kênh thanh toán -> Webhook URL:
 * https://<domain>/api/payment/payos-webhook
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const data = body.data as Record<string, unknown> | undefined;
  const signature = String(body.signature || "").trim();

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return NextResponse.json({ error: "Thiếu dữ liệu giao dịch PayOS" }, { status: 400 });
  }

  const numericOrderCode = Number(data.orderCode || 0);

  if (!isPayosConfigured()) {
    // Cho phép lưu Webhook URL trên my.payos.vn trước khi dán PAYOS_CHECKSUM_KEY vào .env (chỉ áp dụng cho gói ping test cố định orderCode=123, không đụng đơn hàng nào)
    if (numericOrderCode === 123 && String(data.description || "") === "VQRIO123") {
      return NextResponse.json({
        ok: true,
        ping: true,
        configured: false,
        message: "PayOS Webhook URL reachable — hãy điền PAYOS_CHECKSUM_KEY vào .env để kích hoạt",
      });
    }
    return NextResponse.json(
      { error: "PayOS chưa được cấu hình (thiếu PAYOS_CHECKSUM_KEY trong .env)" },
      { status: 503 }
    );
  }

  if (!verifyPayosWebhookSignature(data, signature)) {
    return NextResponse.json({ error: "Chữ ký HMAC-SHA256 PayOS không hợp lệ" }, { status: 401 });
  }

  // PayOS gửi gói test ping (orderCode: 123) khi người dùng bấm "Lưu Webhook" trên trang quản trị my.payos.vn
  if (numericOrderCode === 123) {
    return NextResponse.json({ ok: true, ping: true, configured: true, message: "PayOS Webhook verified" });
  }

  const code = String(body.code || "");
  const isSuccess = code === "00" && body.success !== false;
  if (!isSuccess) {
    return NextResponse.json({ ok: true, ignored: true, reason: "NON_SUCCESS_CODE" });
  }

  const cpsOrderCode = resolveCpsOrderCodeFromPayos(
    numericOrderCode,
    typeof data.description === "string" ? data.description : undefined
  );
  if (!cpsOrderCode) {
    return NextResponse.json({ error: "Không ánh xạ được mã đơn hàng CellphoneS" }, { status: 400 });
  }

  const orders = await getOrders({ query: cpsOrderCode });
  const order = orders.find((o) => o.orderCode === cpsOrderCode);
  if (!order) {
    return NextResponse.json({ error: "Đơn hàng không tồn tại" }, { status: 404 });
  }

  if (order.orderStatus === "CANCELLED") {
    return NextResponse.json({ error: "Đơn hàng đã hủy" }, { status: 409 });
  }

  const paidAmount = Number(data.amount || 0);
  if (!Number.isFinite(paidAmount) || paidAmount < order.totalAmount) {
    return NextResponse.json(
      { error: "Số tiền thanh toán PayOS nhỏ hơn giá trị đơn hàng", received: paidAmount, expected: order.totalAmount },
      { status: 400 }
    );
  }

  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ ok: true, idempotent: true, orderCode: order.orderCode });
  }

  const nextStatus = order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus;
  const updated = await updateOrderStatusRecord(order.id, nextStatus, "PAID");
  return NextResponse.json({ ok: true, order: updated });
}
