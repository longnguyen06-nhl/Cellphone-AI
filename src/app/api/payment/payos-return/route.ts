import { NextResponse } from "next/server";
import { getPublicOrigin, resolveCpsOrderCodeFromPayos } from "@/lib/payment/gateway";
import { getOrders } from "@/lib/data-store";

export const dynamic = "force-dynamic";

/**
 * Trang hứng trình duyệt quay về từ PayOS Checkout
 * Bảo mật: KHÔNG tự tin query `?status=PAID` để tự đóng dấu PAID (phải chờ PayOS Webhook HMAC-SHA256 xác thực).
 * Nếu webhook đã về -> nhảy thẳng `/gio-hang?paid=...`, nếu webhook đang trên đường về -> `/gio-hang?checking=...` để polling tự xác nhận.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = getPublicOrigin(req);

  const cancel = url.searchParams.get("cancel") === "true";
  const status = (url.searchParams.get("status") || "").toUpperCase();
  const cpsParam = (url.searchParams.get("cps") || "").trim().toUpperCase();
  const numericCode = Number(url.searchParams.get("orderCode") || 0);

  if (cancel || status === "CANCELLED") {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=PAYOS_CANCELLED", origin));
  }

  const orderCode =
    cpsParam || (numericCode > 0 ? resolveCpsOrderCodeFromPayos(numericCode) : null);

  if (!orderCode) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_NOT_FOUND", origin));
  }

  const orders = await getOrders({ query: orderCode });
  const order = orders.find((o) => o.orderCode === orderCode);
  if (!order) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_NOT_FOUND", origin));
  }

  if (order.paymentStatus === "PAID") {
    return NextResponse.redirect(
      new URL(`/gio-hang?paid=${encodeURIComponent(order.orderCode)}`, origin)
    );
  }

  return NextResponse.redirect(
    new URL(`/gio-hang?checking=${encodeURIComponent(order.orderCode)}`, origin)
  );
}
