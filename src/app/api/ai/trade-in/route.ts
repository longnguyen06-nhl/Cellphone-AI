import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runVisionTradeIn } from "@/lib/ai/services";

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LENGTH = 3_500_000; // ~2.5MB decoded

function extractValidatedImage(rawBase64: unknown, rawMime: unknown): {
  ok: boolean;
  base64?: string;
  mimeType?: string;
  error?: string;
  status?: number;
} {
  if (!rawBase64) return { ok: true };
  const str = String(rawBase64).trim();
  if (!str) return { ok: true };
  if (str.length > MAX_BASE64_LENGTH) {
    return { ok: false, error: "Ảnh tải lên vượt quá giới hạn 2.5MB — vui lòng chọn ảnh nhẹ hơn.", status: 413 };
  }

  let mimeType = String(rawMime || "image/jpeg").trim().toLowerCase();
  let dataPart = str;
  const dataUrlMatch = str.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    dataPart = dataUrlMatch[2];
  }
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return { ok: false, error: "Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP.", status: 400 };
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(dataPart.slice(0, 200))) {
    return { ok: false, error: "Dữ liệu ảnh tải lên không hợp lệ.", status: 400 };
  }
  return { ok: true, base64: dataPart, mimeType };
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ" }, { status: 400 });
  }

  try {
    const user = await getCurrentUser();
    const deviceName = String(body.deviceName || "").trim();
    if (!deviceName) {
      return NextResponse.json({ error: "Vui lòng nhập hoặc chọn tên máy cũ" }, { status: 400 });
    }
    if (deviceName.length > 100) {
      return NextResponse.json({ error: "Tên thiết bị tối đa 100 ký tự" }, { status: 400 });
    }

    const imgCheck = extractValidatedImage(body.imageBase64, body.imageMimeType);
    if (!imgCheck.ok) {
      return NextResponse.json({ error: imgCheck.error }, { status: imgCheck.status || 400 });
    }

    const rawBattery = Number(body.batteryHealth ?? 88);
    const batteryHealth = Number.isFinite(rawBattery)
      ? Math.max(50, Math.min(100, Math.round(rawBattery)))
      : 88;

    const result = await runVisionTradeIn({
      deviceName,
      storage: String(body.storage || "256GB").slice(0, 32),
      batteryHealth,
      conditionInput: String(body.conditionInput || "").slice(0, 400),
      targetProductId: body.targetProductId ? String(body.targetProductId) : undefined,
      imageBase64: imgCheck.base64,
      imageMimeType: imgCheck.mimeType,
      userId: user?.id,
    });

    if (result.rejected) {
      return NextResponse.json(
        { rejected: true, code: result.code, error: result.reason, suggestion: result.suggestion },
        { status: 422 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi AI Vision Trade-in" },
      { status: 500 }
    );
  }
}
