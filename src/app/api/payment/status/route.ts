import { NextResponse } from "next/server";
import { getOrders } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: "Thiếu mã đơn hàng" }, { status: 400 });
  }
  const orders = await getOrders({ query: code });
  const order = orders.find((o) => o.orderCode === code);
  if (!order) {
    return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
  }
  return NextResponse.json(
    {
      orderCode: order.orderCode,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      totalAmount: order.totalAmount,
      activatedImeis: order.activatedImeis || [],
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
