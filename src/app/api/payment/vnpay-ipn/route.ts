import { NextResponse } from "next/server";
import { verifyVnpaySignature } from "@/lib/payment/gateway";
import { getOrders, updateOrderStatusRecord } from "@/lib/data-store";

export const dynamic = "force-dynamic";

/**
 * VNPay Server-to-Server IPN (Instant Payment Notification) chuẩn v2.1.0
 * Tài liệu VNPay yêu cầu trả JSON: { RspCode, Message }
 *   00: Confirm Success
 *   01: Order not found
 *   02: Order already confirmed / cancelled
 *   04: Invalid amount
 *   97: Invalid Checksum
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const check = verifyVnpaySignature(url.searchParams);

    if (!check.valid) {
      return NextResponse.json({ RspCode: "97", Message: "Invalid Checksum" });
    }

    if (!check.orderCode) {
      return NextResponse.json({ RspCode: "01", Message: "Order not found" });
    }

    const orders = await getOrders({ query: check.orderCode });
    const order = orders.find((o) => o.orderCode === check.orderCode);
    if (!order) {
      return NextResponse.json({ RspCode: "01", Message: "Order not found" });
    }

    if (Math.round(check.amount) !== Math.round(order.totalAmount)) {
      return NextResponse.json({ RspCode: "04", Message: "Invalid amount" });
    }

    if (order.paymentStatus === "PAID") {
      return NextResponse.json({ RspCode: "02", Message: "Order already confirmed" });
    }

    if (order.orderStatus === "CANCELLED") {
      return NextResponse.json({ RspCode: "02", Message: "Order already cancelled" });
    }

    const txOk = !check.transactionStatus || check.transactionStatus === "00";
    if (check.responseCode === "00" && txOk) {
      const nextStatus = order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus;
      await updateOrderStatusRecord(order.id, nextStatus, "PAID");
    } else {
      await updateOrderStatusRecord(order.id, order.orderStatus, "FAILED");
    }

    return NextResponse.json({ RspCode: "00", Message: "Confirm Success" });
  } catch {
    return NextResponse.json({ RspCode: "99", Message: "Unknown error" });
  }
}
