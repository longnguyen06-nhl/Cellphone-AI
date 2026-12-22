import { NextResponse } from "next/server";
import { runExplainProductSpecs, runSmartCompare } from "@/lib/ai/services";
import type { PersonaKey } from "@/types";

const VALID_PERSONAS: PersonaKey[] = ["gaming", "camera", "battery", "office", "student"];

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }

  try {
    if (body.mode === "explain") {
      const slug = String(body.slug || "").trim();
      if (!slug) {
        return NextResponse.json({ error: "Thiếu mã sản phẩm cần giải thích thông số" }, { status: 400 });
      }
      const explained = await runExplainProductSpecs(slug);
      if (!explained) {
        return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
      }
      return NextResponse.json(explained);
    }

    const ids = Array.isArray(body.products)
      ? Array.from(new Set(body.products.map((x) => String(x || "").trim()).filter(Boolean)))
      : [];
    const reqPersona = String(body.persona || "gaming") as PersonaKey;
    const persona: PersonaKey = VALID_PERSONAS.includes(reqPersona) ? reqPersona : "gaming";

    if (ids.length < 2) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 2 sản phẩm khác nhau để AI so sánh chính xác" },
        { status: 400 }
      );
    }

    const result = await runSmartCompare(ids, persona);
    if ("tooFew" in result && result.tooFew) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi AI So sánh thông minh" },
      { status: 500 }
    );
  }
}
