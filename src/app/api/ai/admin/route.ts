import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  runAdminAutoCatalog,
  runAdminBiAnalyst,
  runAdminDemandForecast,
  runAdminModerationAndPromo,
} from "@/lib/ai/services";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Cần đăng nhập quyền Quản trị viên (Admin) — bạn có thể dùng nút Chuyển nhanh Demo trên thanh tiêu đề" },
      { status: 403 }
    );
  }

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
    const tool = String(body.tool || "");

    if (tool === "bi") {
      const raw = typeof body.question === "string" ? body.question.trim().slice(0, 400) : "";
      const question = raw || "Phân tích tổng quan doanh thu 6 tháng gần nhất và dự báo tháng tới";
      const result = await runAdminBiAnalyst(question);
      return NextResponse.json(result);
    }

    if (tool === "auto-catalog") {
      const rawInput = String(body.rawInput || "").trim().slice(0, 600);
      const rawImg = body.imageBase64 ? String(body.imageBase64).trim() : "";
      if (!rawInput && !rawImg) {
        return NextResponse.json(
          { error: "Vui lòng nhập tên sản phẩm/ghi chú thô hoặc tải ảnh thông số" },
          { status: 400 }
        );
      }

      let imageBase64: string | undefined;
      let imageMimeType = String(body.imageMimeType || "image/jpeg").trim().toLowerCase();
      if (rawImg) {
        if (rawImg.length > 3_500_000) {
          return NextResponse.json({ error: "Ảnh thông số vượt quá 2.5MB" }, { status: 413 });
        }
        const m = rawImg.match(/^data:([^;]+);base64,([\s\S]+)$/i);
        if (m) {
          imageMimeType = m[1].trim().toLowerCase();
          imageBase64 = m[2].replace(/\s+/g, "");
        } else if (rawImg.startsWith("data:")) {
          return NextResponse.json({ error: "Định dạng ảnh Data URI không hợp lệ" }, { status: 400 });
        } else {
          imageBase64 = rawImg.replace(/\s+/g, "");
        }
        if (!ALLOWED_MIMES.has(imageMimeType)) {
          return NextResponse.json({ error: "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP" }, { status: 400 });
        }
        if (!imageBase64 || !/^[A-Za-z0-9+/=]+$/.test(imageBase64)) {
          return NextResponse.json({ error: "Dữ liệu ảnh base64 không hợp lệ" }, { status: 400 });
        }
      }

      const result = await runAdminAutoCatalog({
        rawInput,
        imageBase64,
        imageMimeType,
      });
      if (result.rejected) {
        return NextResponse.json({ rejected: true, error: result.error }, { status: 400 });
      }
      return NextResponse.json(result);
    }

    if (tool === "forecast") {
      const result = await runAdminDemandForecast({ forceRefresh: Boolean(body.forceRefresh) });
      return NextResponse.json(result);
    }

    if (tool === "moderation-promo") {
      const result = await runAdminModerationAndPromo();
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Công cụ AI quản trị không hợp lệ" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xử lý Admin AI" },
      { status: 500 }
    );
  }
}
