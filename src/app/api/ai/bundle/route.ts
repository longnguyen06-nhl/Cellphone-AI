import { NextResponse } from "next/server";
import { runSmartBundleAndInstallment } from "@/lib/ai/services";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ" }, { status: 400 });
  }

  try {
    const productSlugOrId = String(body.product || "").trim();
    if (!productSlugOrId) {
      return NextResponse.json({ error: "Thiếu mã sản phẩm" }, { status: 400 });
    }

    const hasIncome =
      body.monthlyIncome !== undefined &&
      body.monthlyIncome !== null &&
      String(body.monthlyIncome).trim() !== "";
    const rawIncome = hasIncome ? Number(body.monthlyIncome) : undefined;

    const hasDown =
      body.downPaymentPercent !== undefined &&
      body.downPaymentPercent !== null &&
      String(body.downPaymentPercent).trim() !== "";
    const rawDown = hasDown ? Number(body.downPaymentPercent) : 20;

    const result = await runSmartBundleAndInstallment({
      productSlugOrId,
      variantId: body.variantId ? String(body.variantId) : undefined,
      monthlyIncome:
        rawIncome !== undefined && Number.isFinite(rawIncome)
          ? Math.max(1_000_000, rawIncome)
          : undefined,
      downPaymentPercent: Number.isFinite(rawDown) ? Math.max(0, Math.min(80, rawDown)) : 20,
      skipBundles: Boolean(body.skipBundles),
    });
    if (!result) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi AI Smart Bundle & Trả góp" },
      { status: 500 }
    );
  }
}
