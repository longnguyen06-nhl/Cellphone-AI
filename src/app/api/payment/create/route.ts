import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildVietQrPayment,
  buildVnpayPaymentUrl,
  createMomoPaymentSession,
  createPayosPaymentLink,
  getPublicOrigin,
  isMomoConfigured,
  isPayosConfigured,
  isVnpayConfigured,
  normalizeVnpayIp,
} from "@/lib/payment/gateway";
import { getOrders } from "@/lib/data-store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const orderCode = String(body.orderCode || "").trim();
    const method = String(body.paymentMethod || "VNPAY_QR");
    const orders = await getOrders({ query: orderCode });
    const order = orders.find((o) => o.orderCode === orderCode);

    if (!order) {
      return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
    }
    if (order.orderStatus === "CANCELLED") {
      return NextResponse.json({ error: "Đơn hàng đã bị hủy, không thể thanh toán" }, { status: 409 });
    }
    if (order.paymentStatus === "PAID") {
      return NextResponse.json({
        ok: true,
        alreadyPaid: true,
        orderCode: order.orderCode,
        amount: order.totalAmount,
      });
    }

    const origin = getPublicOrigin(req);
    const ipAddr = normalizeVnpayIp(req);
    const vietQr = buildVietQrPayment(order.orderCode, order.totalAmount);

    // 1. VNPay v2.1.0 URL (nếu đã điền VNP_TMN_CODE & VNP_HASH_SECRET)
    const vnpayUrl =
      method === "VNPAY_QR"
        ? buildVnpayPaymentUrl({
            orderCode: order.orderCode,
            amount: order.totalAmount,
            returnUrl: `${origin}/api/payment/vnpay-return`,
            ipAddr,
          })
        : null;

    // 2. PayOS API v2 Link & Dynamic VietQR (chỉ gọi khi khách chọn VNPAY_QR và đã cấu hình PayOS)
    const payosPromise =
      method === "VNPAY_QR" && isPayosConfigured()
        ? createPayosPaymentLink({
            orderCode: order.orderCode,
            amount: order.totalAmount,
            returnUrl: `${origin}/api/payment/payos-return?cps=${encodeURIComponent(order.orderCode)}`,
            cancelUrl: `${origin}/gio-hang?paymentError=PAYOS_CANCELLED`,
            buyerName: order.customerName,
            buyerPhone: order.customerPhone,
            buyerEmail: order.customerEmail,
          })
        : Promise.resolve({ session: null, error: undefined });

    // 3. MoMo API v2 Session (nếu khách chọn MOMO_QR và đã điền MOMO_PARTNER_CODE / ACCESS_KEY / SECRET_KEY)
    const momoPromise =
      method === "MOMO_QR" && isMomoConfigured()
        ? createMomoPaymentSession({
            orderCode: order.orderCode,
            amount: order.totalAmount,
            redirectUrl: `${origin}/api/payment/momo-return`,
            ipnUrl: `${origin}/api/payment/momo-ipn`,
          })
        : Promise.resolve({ session: null, error: undefined });

    const [payosRes, momoRes] = await Promise.all([payosPromise, momoPromise]);

    const user = await getCurrentUser();
    const hasProductionSecret = Boolean(
      process.env.PAYMENT_WEBHOOK_SECRET?.trim() ||
        isPayosConfigured() ||
        isVnpayConfigured() ||
        isMomoConfigured()
    );
    const demoConfirmEnabled =
      !hasProductionSecret ||
      process.env.ALLOW_DEMO_PAYMENT_CONFIRM === "true" ||
      user?.role === "ADMIN";

    return NextResponse.json({
      ok: true,
      orderCode: order.orderCode,
      amount: order.totalAmount,
      paymentMethod: method,
      vnpayConfigured: isVnpayConfigured(),
      vnpayUrl,
      payosConfigured: isPayosConfigured(),
      payos: payosRes.session,
      payosError: payosRes.error,
      momoConfigured: isMomoConfigured(),
      momo: momoRes.session,
      momoError: momoRes.error,
      vietQr,
      demoConfirmEnabled,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khởi tạo thanh toán" },
      { status: 500 }
    );
  }
}
