import { NextResponse } from "next/server";
import {
  extractCpsOrderCodeFromMomo,
  getPublicOrigin,
  verifyMomoCallbackSignature,
} from "@/lib/payment/gateway";
import { getOrders, updateOrderStatusRecord } from "@/lib/data-store";

export const dynamic = "force-dynamic";

/**
 * Official MoMo API v2 Redirect Return Handler (HMAC-SHA256 verified)
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = getPublicOrigin(req);
  const sp = url.searchParams;

  const payload: Record<string, string | undefined> = {
    partnerCode: sp.get("partnerCode") ?? "",
    orderId: sp.get("orderId") ?? "",
    requestId: sp.get("requestId") ?? "",
    amount: sp.get("amount") ?? "",
    orderInfo: sp.get("orderInfo") ?? "",
    orderType: sp.get("orderType") ?? "",
    transId: sp.get("transId") ?? "",
    resultCode: sp.get("resultCode") ?? "",
    message: sp.get("message") ?? "",
    payType: sp.get("payType") ?? "",
    responseTime: sp.get("responseTime") ?? "",
    extraData: sp.get("extraData") ?? "",
    signature: sp.get("signature") ?? "",
  };

  const valid = verifyMomoCallbackSignature(payload);
  const resultCode = Number(payload.resultCode ?? -1);

  if (!valid || resultCode !== 0) {
    return NextResponse.redirect(
      new URL(
        `/gio-hang?paymentError=${encodeURIComponent(
          valid ? `MOMO_${payload.resultCode || "FAILED"}` : "INVALID_SIGNATURE"
        )}`,
        origin
      )
    );
  }

  const cpsOrderCode = extractCpsOrderCodeFromMomo({
    extraData: payload.extraData,
    orderId: payload.orderId,
    orderInfo: payload.orderInfo,
  });

  if (!cpsOrderCode) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_NOT_FOUND", origin));
  }

  const orders = await getOrders({ query: cpsOrderCode });
  const order = orders.find((o) => o.orderCode === cpsOrderCode);
  if (!order) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_NOT_FOUND", origin));
  }
  if (order.orderStatus === "CANCELLED") {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=ORDER_CANCELLED", origin));
  }

  const amount = Number(payload.amount || 0);
  if (Math.round(amount) !== Math.round(order.totalAmount)) {
    return NextResponse.redirect(new URL("/gio-hang?paymentError=AMOUNT_MISMATCH", origin));
  }

  if (order.paymentStatus !== "PAID") {
    const nextStatus = order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus;
    await updateOrderStatusRecord(order.id, nextStatus, "PAID");
  }

  return NextResponse.redirect(
    new URL(`/gio-hang?paid=${encodeURIComponent(order.orderCode)}`, origin)
  );
}
