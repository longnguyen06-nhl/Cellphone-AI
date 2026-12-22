import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { addNewsletterSubscriber, getNewsletterSubscribers } from "@/lib/data-store";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền xem danh sách đăng ký" }, { status: 403 });
  }
  const subscribers = await getNewsletterSubscribers();
  return NextResponse.json({ subscribers }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase().slice(0, 120);
  const phone = String(body.phone || "").trim().slice(0, 20);
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Vui lòng nhập địa chỉ Email hợp lệ" }, { status: 400 });
  }

  const { subscriber, alreadySubscribed } = await addNewsletterSubscriber(email, phone || undefined);
  return NextResponse.json(
    {
      ok: true,
      alreadySubscribed,
      subscriber,
      message: alreadySubscribed
        ? "Email này đã đăng ký nhận tin ưu đãi Smember trước đó!"
        : "Đăng ký nhận tin khuyến mãi & voucher Smember thành công!",
    },
    { status: alreadySubscribed ? 200 : 201 }
  );
}
