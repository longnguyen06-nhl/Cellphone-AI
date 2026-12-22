import { NextResponse } from "next/server";
import { getPublicOrigin, verifyVnpaySignature } from "@/lib/payment/gateway";
import { getOrders, updateOrderStatusRecord } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = getPublicOrigin(req);
  const check = verifyVnpaySignature(url.searchParams);

  const txOk = !check.transactionStatus || check.transactionStatus === "00";
  if (!check.valid) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=INVALID_SIGNATURE", origin));
  }
  if (check.responseCode !== "00" || !txOk || !check.orderCode) {
    return NextResponse.redirect(
      new URL(
        `/gio-hang?paymentError=${encodeURIComponent(check.responseCode || "TRANSACTION_FAILED")}`,
        origin
      )
    );
  }

  const orders = await getOrders({ query: check.orderCode });
  const order = orders.find((o) => o.orderCode === check.orderCode);
  if (!order) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_NOT_FOUND", origin));
  }
  if (order.orderStatus === "CANCELLED") {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_CANCELLED", origin));
  }
  if (Math.round(check.amount) !== Math.round(order.totalAmount)) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=AMOUNT_MISMATCH", origin));
  }

  // Idempotent: giữ nguyên tiến độ nếu đơn đã PAID / SHIPPING / DELIVERED
  if (order.paymentStatus !== "PAID") {
    const nextStatus = order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus;
    await updateOrderStatusRecord(order.id, nextStatus, "PAID");
  }

  return NextResponse.redirect(
    new URL(`/gio-hang?paid=${encodeURIComponent(order.orderCode)}`, origin)
  );
}
