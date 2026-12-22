import { NextResponse } from "next/server";
import { runReviewIntelligence } from "@/lib/ai/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const product = (searchParams.get("product") || "").trim();
    if (!product) {
      return NextResponse.json({ error: "Thiếu mã sản phẩm" }, { status: 400 });
    }
    const result = await runReviewIntelligence(product);
    if (!result) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi AI Phân tích đánh giá" },
      { status: 500 }
    );
  }
}
