import { NextResponse } from "next/server";
import {
  extractCpsOrderCodeFromMomo,
  isMomoConfigured,
  verifyMomoCallbackSignature,
} from "@/lib/payment/gateway";
import { getOrders, updateOrderStatusRecord } from "@/lib/data-store";

/**
 * Official MoMo API v2 Server-to-Server IPN (HMAC-SHA256 verified)
 */
export async function POST(req: Request) {
  let body: Record<string, string | number | undefined>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ resultCode: 1005, message: "Invalid JSON" }, { status: 400 });
  }

  if (!isMomoConfigured()) {
    return NextResponse.json(
      { resultCode: 99, message: "MoMo chưa được cấu hình trong .env" },
      { status: 503 }
    );
  }

  if (!verifyMomoCallbackSignature(body)) {
    return NextResponse.json({ resultCode: 1006, message: "Invalid MoMo signature" }, { status: 401 });
  }

  const cpsOrderCode = extractCpsOrderCodeFromMomo({
    extraData: typeof body.extraData === "string" ? body.extraData : undefined,
    orderId: typeof body.orderId === "string" ? body.orderId : undefined,
    orderInfo: typeof body.orderInfo === "string" ? body.orderInfo : undefined,
  });

  if (!cpsOrderCode) {
    return NextResponse.json({ resultCode: 1005, message: "Order code not found" }, { status: 400 });
  }

  const orders = await getOrders({ query: cpsOrderCode });
  const order = orders.find((o) => o.orderCode === cpsOrderCode);
  if (!order) {
    return NextResponse.json({ resultCode: 1005, message: "Order not found" }, { status: 404 });
  }

  const amount = Number(body.amount || 0);
  if (!Number.isFinite(amount) || Math.round(amount) !== Math.round(order.totalAmount)) {
    return NextResponse.json({ resultCode: 1005, message: "Amount mismatch" }, { status: 400 });
  }

  if (order.orderStatus === "CANCELLED") {
    return NextResponse.json({ resultCode: 0, message: "Order already cancelled" });
  }

  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ resultCode: 0, message: "Already confirmed" });
  }

  const resultCode = Number(body.resultCode);
  if (resultCode === 0) {
    const nextStatus = order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus;
    await updateOrderStatusRecord(order.id, nextStatus, "PAID");
  } else {
    await updateOrderStatusRecord(order.id, order.orderStatus, "FAILED");
  }

  return NextResponse.json({ resultCode: 0, message: "Confirmed" });
}
