import { NextResponse } from "next/server";
import { runSemanticAndVisualSearch } from "@/lib/ai/services";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LENGTH = 3_500_000;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu tìm kiếm không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu tìm kiếm không hợp lệ" }, { status: 400 });
  }

  try {
    const query = body.query ? String(body.query).trim().slice(0, 300) : "";
    const rawImg = body.imageBase64 ? String(body.imageBase64).trim() : "";

    if (!query && !rawImg) {
      return NextResponse.json({ error: "Vui lòng nhập mô tả hoặc tải ảnh sản phẩm" }, { status: 400 });
    }

    let imageBase64: string | undefined;
    let imageMimeType = String(body.imageMimeType || "image/jpeg").trim().toLowerCase();

    if (rawImg) {
      if (rawImg.length > MAX_BASE64_LENGTH) {
        return NextResponse.json({ error: "Ảnh vượt quá 2.5MB — vui lòng chọn ảnh nhỏ hơn." }, { status: 413 });
      }
      const match = rawImg.match(/^data:([^;]+);base64,([\s\S]+)$/i);
      if (match) {
        imageMimeType = match[1].trim().toLowerCase();
        imageBase64 = match[2].replace(/\s+/g, "");
      } else if (rawImg.startsWith("data:")) {
        return NextResponse.json({ error: "Định dạng ảnh Data URI không hợp lệ." }, { status: 400 });
      } else {
        imageBase64 = rawImg.replace(/\s+/g, "");
      }
      if (!ALLOWED_MIMES.has(imageMimeType)) {
        return NextResponse.json({ error: "Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP." }, { status: 400 });
      }
      if (!imageBase64 || !/^[A-Za-z0-9+/=]+$/.test(imageBase64)) {
        return NextResponse.json({ error: "Dữ liệu ảnh base64 không hợp lệ." }, { status: 400 });
      }
    }

    const result = await runSemanticAndVisualSearch({
      query,
      imageBase64,
      imageMimeType,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi AI Tìm kiếm thông minh" },
      { status: 500 }
    );
  }
}
