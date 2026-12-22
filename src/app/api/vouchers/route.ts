import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  addVoucherRecord,
  deleteVoucherRecord,
  getAllVouchers,
  getVouchers,
  updateVoucherRecord,
} from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const wantAll = searchParams.get("all") === "true";
  if (wantAll) {
    const user = await getCurrentUser();
    if (user?.role === "ADMIN") {
      const vouchers = await getAllVouchers();
      return NextResponse.json({ vouchers }, { headers: { "Cache-Control": "no-store" } });
    }
  }
  const vouchers = await getVouchers();
  return NextResponse.json({ vouchers }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền phát hành mã giảm giá" },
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
    const code = String(body.code || "").trim().toUpperCase();
    const title = String(body.title || "").trim();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) {
      return NextResponse.json(
        { error: "Mã voucher phải gồm 4–20 ký tự chữ in hoa/số (không dấu, không khoảng trắng)" },
        { status: 400 }
      );
    }
    if (title.length < 4 || title.length > 160) {
      return NextResponse.json({ error: "Tiêu đề voucher phải từ 4 đến 160 ký tự" }, { status: 400 });
    }

    const discountType = String(body.discountType || "");
    if (discountType !== "PERCENT" && discountType !== "FIXED") {
      return NextResponse.json({ error: "Loại giảm giá phải là PERCENT hoặc FIXED" }, { status: 400 });
    }

    const discountValue = Number(body.discountValue);
    if (!Number.isInteger(discountValue)) {
      return NextResponse.json({ error: "Giá trị giảm phải là số nguyên hợp lệ" }, { status: 400 });
    }
    if (discountType === "PERCENT" && (discountValue < 1 || discountValue > 50)) {
      return NextResponse.json({ error: "Voucher giảm theo % phải từ 1% đến 50%" }, { status: 400 });
    }
    if (discountType === "FIXED" && (discountValue < 10_000 || discountValue > 20_000_000)) {
      return NextResponse.json(
        { error: "Voucher giảm tiền trực tiếp phải từ 10.000đ đến 20.000.000đ" },
        { status: 400 }
      );
    }

    const minOrderAmount =
      body.minOrderAmount !== undefined && body.minOrderAmount !== ""
        ? Number(body.minOrderAmount)
        : 0;
    if (!Number.isInteger(minOrderAmount) || minOrderAmount < 0) {
      return NextResponse.json({ error: "Đơn tối thiểu phải là số nguyên >= 0" }, { status: 400 });
    }
    if (discountType === "FIXED" && minOrderAmount < discountValue) {
      return NextResponse.json(
        { error: "Với mã giảm tiền trực tiếp, Đơn tối thiểu phải lớn hơn hoặc bằng Giá trị giảm" },
        { status: 400 }
      );
    }

    let maxDiscount: number | undefined;
    if (discountType === "PERCENT") {
      if (body.maxDiscount !== undefined && body.maxDiscount !== "" && body.maxDiscount !== null) {
        const parsedMax = Number(body.maxDiscount);
        if (!Number.isInteger(parsedMax) || parsedMax < 10_000 || parsedMax > 10_000_000) {
          return NextResponse.json({ error: "Mức giảm tối đa không hợp lệ" }, { status: 400 });
        }
        maxDiscount = parsedMax;
      } else {
        maxDiscount = 1_000_000;
      }
    }

    let expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    if (body.expiresAt) {
      const parsedExp = Date.parse(String(body.expiresAt));
      if (!Number.isFinite(parsedExp) || parsedExp <= Date.now()) {
        return NextResponse.json({ error: "Ngày hết hạn voucher phải lớn hơn thời điểm hiện tại" }, { status: 400 });
      }
      expiresAt = new Date(parsedExp).toISOString();
    }

    const created = await addVoucherRecord({
      code,
      title,
      discountType,
      discountValue,
      maxDiscount,
      minOrderAmount,
      active: true,
      expiresAt,
    });
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, voucher: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_VOUCHER") {
      return NextResponse.json({ error: "Mã voucher này đã tồn tại trên hệ thống" }, { status: 409 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể phát hành voucher" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền cập nhật voucher" },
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
  const id = String(body.id || body.code || "").trim();
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã/ID voucher cần cập nhật" }, { status: 400 });
  }
  const updated = await updateVoucherRecord(id, {
    active: typeof body.active === "boolean" ? body.active : undefined,
    title: typeof body.title === "string" ? body.title : undefined,
    discountValue: body.discountValue !== undefined ? Number(body.discountValue) : undefined,
    maxDiscount: body.maxDiscount !== undefined ? Number(body.maxDiscount) : undefined,
    minOrderAmount: body.minOrderAmount !== undefined ? Number(body.minOrderAmount) : undefined,
  });
  if (!updated) {
    return NextResponse.json({ error: "Không tìm thấy mã voucher" }, { status: 404 });
  }
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, voucher: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền xóa voucher" },
      { status: 403 }
    );
  }
  const { searchParams } = new URL(req.url);
  const id = (searchParams.get("id") || searchParams.get("code") || "").trim();
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID hoặc mã voucher cần xóa" }, { status: 400 });
  }
  const removed = await deleteVoucherRecord(id);
  if (!removed) {
    return NextResponse.json({ error: "Không tìm thấy voucher để xóa" }, { status: 404 });
  }
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, id });
}
