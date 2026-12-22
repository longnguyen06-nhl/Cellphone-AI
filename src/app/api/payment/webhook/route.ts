import crypto from "crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOrders, updateOrderStatusRecord } from "@/lib/data-store";
import {
  isMomoConfigured,
  isPayosConfigured,
  isVietQrCustomConfigured,
  isVnpayConfigured,
} from "@/lib/payment/gateway";

function verifyWebhookSecret(req: Request, configuredSecret: string): boolean {
  const headerRaw =
    req.headers.get("authorization") ||
    req.headers.get("x-webhook-secret") ||
    req.headers.get("secure-token") ||
    "";
  const provided = headerRaw.replace(/^(?:Apikey|Bearer)\s+/i, "").trim();
  const a = Buffer.from(provided, "utf-8");
  const b = Buffer.from(configuredSecret, "utf-8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractCpsOrderCode(text: string): string | null {
  const m = text.match(/CPS-?(\d{6})-?(\d{4,6})/i);
  if (!m) return null;
  return `CPS-${m[1]}-${m[2]}`;
}

/**
 * Webhook nhận thông báo biến động số dư tự động từ SePay / PayOS / Casso
 * hoặc xác nhận thanh toán Sandbox khi demo (fail-closed khi có cổng production).
 */
export async function POST(req: Request) {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;

  try {
    const configuredSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim() || "";
    const hasProductionPayment = Boolean(
      configuredSecret ||
        isPayosConfigured() ||
        isVnpayConfigured() ||
        isMomoConfigured() ||
        isVietQrCustomConfigured()
    );
    const isDemoConfirm = Boolean(body.demoConfirm);

    if (isDemoConfirm) {
      // Fail-closed: nếu đã bật bất kỳ cổng thật nào mà không mở cờ ALLOW_DEMO_PAYMENT_CONFIRM, chỉ ADMIN được phép giả lập
      if (hasProductionPayment && process.env.ALLOW_DEMO_PAYMENT_CONFIRM !== "true") {
        const user = await getCurrentUser();
        if (!user || user.role !== "ADMIN") {
          return NextResponse.json(
            {
              error:
                "Chế độ giả lập thanh toán đã tắt trên môi trường production (chỉ Admin được phép)",
            },
            { status: 403 }
          );
        }
      }
    } else {
      if (configuredSecret) {
        if (!verifyWebhookSecret(req, configuredSecret)) {
          return NextResponse.json({ error: "Invalid webhook secret" }, { status: 401 });
        }
      } else if (hasProductionPayment) {
        return NextResponse.json(
          { error: "PAYMENT_WEBHOOK_SECRET chưa được cấu hình — từ chối webhook không xác thực" },
          { status: 503 }
        );
      }
    }

    // Bỏ qua giao dịch tiền ra (SePay transferType: "out")
    if (body.transferType && String(body.transferType).toLowerCase() !== "in") {
      return NextResponse.json({ ok: true, ignored: true, reason: "OUTBOUND_TRANSFER" });
    }

    // Chuẩn hóa danh sách giao dịch (hỗ trợ cả Casso array nhiều giao dịch & SePay/PayOS/demo đơn lẻ)
    const txItems: Array<{ content: string; amount: number }> = [];
    if (Array.isArray(body.data) && body.data.length > 0) {
      for (const row of body.data) {
        if (!row || typeof row !== "object") continue;
        const r = row as Record<string, unknown>;
        txItems.push({
          content: String(r.description || r.content || r.orderCode || ""),
          amount: Number(r.amount ?? r.transferAmount ?? 0),
        });
      }
    } else {
      const dataObj =
        body.data && typeof body.data === "object"
          ? (body.data as Record<string, unknown>)
          : undefined;
      txItems.push({
        content: String(
          body.orderCode || body.content || body.description || dataObj?.description || ""
        ),
        amount: Number(body.transferAmount ?? body.amount ?? dataObj?.amount ?? 0),
      });
    }

    let lastOrder = null;
    let processedCount = 0;
    let idempotentOnly = false;

    for (const tx of txItems) {
      const orderCode = extractCpsOrderCode(tx.content);
      if (!orderCode) {
        if (txItems.length === 1) {
          return NextResponse.json(
            { error: "Không tìm thấy mã đơn CPS-... trong nội dung chuyển khoản" },
            { status: 400 }
          );
        }
        continue;
      }

      const orders = await getOrders({ query: orderCode });
      const order = orders.find((o) => o.orderCode === orderCode);
      if (!order) {
        if (txItems.length === 1) {
          return NextResponse.json({ error: "Đơn hàng không tồn tại" }, { status: 404 });
        }
        continue;
      }

      if (order.orderStatus === "CANCELLED") {
        if (txItems.length === 1) {
          return NextResponse.json(
            { error: "Đơn hàng đã hủy, không thể xác nhận thanh toán" },
            { status: 409 }
          );
        }
        continue;
      }

      if (!Number.isFinite(tx.amount) || tx.amount <= 0) {
        if (txItems.length === 1) {
          return NextResponse.json(
            { error: "Thiếu hoặc sai định dạng số tiền chuyển khoản" },
            { status: 400 }
          );
        }
        continue;
      }

      if (tx.amount < order.totalAmount) {
        if (txItems.length === 1) {
          return NextResponse.json(
            {
              error: "Số tiền chuyển khoản nhỏ hơn tổng đơn hàng",
              received: tx.amount,
              expected: order.totalAmount,
            },
            { status: 400 }
          );
        }
        continue;
      }

      if (order.paymentStatus === "PAID") {
        lastOrder = order;
        idempotentOnly = processedCount === 0;
        processedCount += 1;
        continue;
      }

      const nextOrderStatus = order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus;
      const updated = await updateOrderStatusRecord(order.id, nextOrderStatus, "PAID");
      lastOrder = updated;
      idempotentOnly = false;
      processedCount += 1;
    }

    if (processedCount === 0) {
      return NextResponse.json(
        { error: "Không có giao dịch hợp lệ khớp đơn hàng CellphoneS" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      idempotent: idempotentOnly || undefined,
      processedCount,
      order: lastOrder,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook error" },
      { status: 500 }
    );
  }
}
