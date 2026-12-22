import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  getCurrentUser,
  hashPassword,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";
import { createUserRecord, findUserByEmail, findUserByPhone } from "@/lib/data-store";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^0\d{8,10}$/;

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;

  try {
    const action = String(body.action || "") as "login" | "register" | "demo" | "logout";

    if (action === "logout") {
      await clearSessionCookie();
      return NextResponse.json({ ok: true, user: null });
    }

    if (action === "demo") {
      if (process.env.ALLOW_DEMO_AUTH === "false") {
        return NextResponse.json(
          { error: "Chế độ đăng nhập Demo đã bị tắt trên môi trường Production" },
          { status: 403 }
        );
      }
      const preset = String(body.preset || "").trim();
      const emailMap: Record<string, string> = {
        svip: "svip@cellphones.vn",
        smem: "sinhvien@cellphones.vn",
        admin: "admin@cellphones.vn",
      };
      const targetEmail = emailMap[preset];
      if (!targetEmail) {
        return NextResponse.json({ error: "Tài khoản demo không hợp lệ" }, { status: 400 });
      }
      const user = await findUserByEmail(targetEmail);
      if (!user) {
        return NextResponse.json({ error: "Không tìm thấy tài khoản demo" }, { status: 404 });
      }
      await setSessionCookie(user);
      return NextResponse.json({ ok: true, user: toPublicUser(user) });
    }

    if (action === "login") {
      const rawIdentifier = String(body.identifier || body.phone || body.email || "").trim();
      const password = String(body.password || "");
      if (!rawIdentifier || !password || password.length > 72) {
        return NextResponse.json(
          { error: "Số điện thoại/Email hoặc mật khẩu không chính xác" },
          { status: 401 }
        );
      }
      const user = rawIdentifier.includes("@")
        ? await findUserByEmail(rawIdentifier.toLowerCase())
        : (await findUserByPhone(rawIdentifier)) ||
          (await findUserByEmail(rawIdentifier.toLowerCase()));
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        return NextResponse.json(
          { error: "Số điện thoại/Email hoặc mật khẩu không chính xác" },
          { status: 401 }
        );
      }
      await setSessionCookie(user);
      return NextResponse.json({ ok: true, user: toPublicUser(user) });
    }

    if (action === "register") {
      const rawEmail = String(body.email || "").trim().toLowerCase().slice(0, 120);
      const name = String(body.name || "").trim().slice(0, 80);
      const rawPhone = String(body.phone || "").trim().slice(0, 20);
      const phoneDigits = rawPhone.replace(/[^\d]/g, "");
      const password = String(body.password || "");

      if (name.length < 2 || password.length < 6 || password.length > 72) {
        return NextResponse.json(
          { error: "Vui lòng nhập Họ và tên (từ 2 ký tự) và Mật khẩu từ 6–72 ký tự" },
          { status: 400 }
        );
      }
      if (rawEmail && !EMAIL_RE.test(rawEmail)) {
        return NextResponse.json({ error: "Định dạng Email không hợp lệ" }, { status: 400 });
      }
      if (rawPhone && !PHONE_RE.test(phoneDigits)) {
        return NextResponse.json(
          { error: "Số điện thoại không hợp lệ (gồm 9–11 chữ số, bắt đầu bằng 0)" },
          { status: 400 }
        );
      }
      if (!rawEmail && !phoneDigits) {
        return NextResponse.json(
          { error: "Vui lòng nhập Số điện thoại hoặc Email để đăng ký Smember" },
          { status: 400 }
        );
      }

      const finalEmail = rawEmail || `${phoneDigits}@smember.cellphones.vn`;
      const existingEmail = await findUserByEmail(finalEmail);
      if (existingEmail) {
        return NextResponse.json(
          { error: "Email này đã được đăng ký thành viên Smember" },
          { status: 409 }
        );
      }
      if (phoneDigits) {
        const existingPhone = await findUserByPhone(phoneDigits);
        if (existingPhone) {
          return NextResponse.json(
            { error: "Số điện thoại này đã được đăng ký thành viên Smember" },
            { status: 409 }
          );
        }
      }

      const dob = typeof body.dob === "string" ? body.dob.trim().slice(0, 20) : undefined;
      const isStudent = Boolean(body.isStudent);
      const isBusiness = Boolean(body.isBusiness);

      const passwordHash = await hashPassword(password);
      const created = await createUserRecord({
        email: finalEmail,
        name,
        phone: phoneDigits || undefined,
        dob,
        isStudent,
        isBusiness,
        passwordHash,
      });
      await setSessionCookie(created);
      return NextResponse.json({ ok: true, user: toPublicUser(created) });
    }

    return NextResponse.json({ error: "Hành động không hợp lệ" }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Lỗi xác thực";
    const status = msg.includes("DUPLICATE_EMAIL") ? 409 : 500;
    return NextResponse.json(
      { error: status === 409 ? "Email này đã được đăng ký thành viên Smember" : msg },
      { status }
    );
  }
}
