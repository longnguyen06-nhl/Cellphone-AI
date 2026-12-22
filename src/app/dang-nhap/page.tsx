"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Gift,
  Info,
  Loader2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

function getSafeNextPath(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return fallback;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.68-3.77H1.39v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.38 14.32a7.21 7.21 0 0 1 0-4.64V6.59H1.39a12 12 0 0 0 0 10.82l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.39 6.59l3.99 3.09A7.15 7.15 0 0 1 12 4.75z"
      />
    </svg>
  );
}

function ZaloIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-[22px] h-[22px] shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="24" height="24" rx="6" fill="#0068FF" />
      <path
        d="M6.8 19.8c.3-1.2.4-2.1.4-2.1A7.4 7.4 0 0 1 5.6 13c0-4 3.7-7.2 8.4-7.2 4.6 0 8.4 3.2 8.4 7.2 0 4-3.8 7.2-8.4 7.2-1.2 0-2.4-.2-3.4-.6l-3.8.2z"
        fill="#FFFFFF"
      />
      <text
        x="14"
        y="16.2"
        textAnchor="middle"
        fill="#0068FF"
        fontSize="7.4"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        Zalo
      </text>
    </svg>
  );
}

function RedGiftIcon() {
  return (
    <span className="w-[20px] h-[20px] shrink-0 mt-[2px] inline-flex items-center justify-center text-[#d70018]">
      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
        <path d="M20 7h-2.18A3 3 0 0 0 15 3a2.99 2.99 0 0 0-3 2.09A2.99 2.99 0 0 0 9 3a3 3 0 0 0-2.82 4H4a2 2 0 0 0-2 2v2a1 1 0 0 0 1 1h1v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7h1a1 1 0 0 0 1-1V9a2 2 0 0 0-2-2zM15 5a1 1 0 0 1 0 2h-2V6a1 1 0 0 1 1-1h1zM9 5h1a1 1 0 0 1 1 1v1H9a1 1 0 0 1 0-2zm2 14H6v-7h5v7zm7 0h-5v-7h5v7zm2-9h-7V9h7v1zM4 10V9h7v1H4z" />
      </svg>
    </span>
  );
}

const SMEMBER_BENEFITS: React.ReactNode[] = [
  <>
    <strong className="font-bold text-zinc-900">Chiết khấu đến 5%</strong> khi mua các sản phẩm mua tại CellphoneS
  </>,
  <>
    <strong className="font-bold text-zinc-900">Miễn phí giao hàng</strong> cho thành viên SMEM, SVIP và cho đơn hàng từ 300.000đ
  </>,
  <>
    <strong className="font-bold text-zinc-900">Tặng voucher sinh nhật đến 500.000đ</strong> cho khách hàng thành viên
  </>,
  <>
    Trợ giá thu cũ lên đời <strong className="font-bold text-zinc-900">đến 1 triệu</strong>
  </>,
  <>
    Thăng hạng nhận voucher <strong className="font-bold text-zinc-900">đến 300.000đ</strong>
  </>,
  <>
    Đặc quyền S-Student/S-Teacher <strong className="font-bold text-zinc-900">ưu đãi thêm đến 10%</strong>
  </>,
  <>
    <strong className="font-bold text-zinc-900">S-Business:</strong> Chiết khấu đến 8% dành riêng cho khách hàng doanh nghiệp
  </>,
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth, switchDemoUser, notify } = useApp();

  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const nextUrl = searchParams.get("next");

  const [mode, setMode] = useState<"login" | "register">(initialMode);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register state (matching exact Smember Register screenshots)
  const [regName, setRegName] = useState("");
  const [regDob, setRegDob] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirmPw, setShowRegConfirmPw] = useState(false);
  const [isStudent, setIsStudent] = useState(false);
  const [isBusiness, setIsBusiness] = useState(false);

  const [loading, setLoading] = useState(false);
  const [infoModal, setInfoModal] = useState<null | "policy" | "forgot" | "student" | "business" | "terms">(null);

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "register") setMode("register");
    else if (m === "login") setMode("login");
  }, [searchParams]);

  useEffect(() => {
    if (!infoModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInfoModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [infoModal]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim() || !loginPassword) {
      notify("Vui lòng nhập số điện thoại (hoặc email) và mật khẩu", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          identifier: loginIdentifier.trim(),
          email: loginIdentifier.trim(),
          password: loginPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Số điện thoại/Email hoặc mật khẩu không chính xác", "error");
        return;
      }
      await refreshAuth();
      notify(`Chào mừng ${data.user?.name || "Smember"} quay lại CellphoneS!`);
      const defaultDest = data.user?.role === "ADMIN" ? "/admin" : "/";
      router.push(getSafeNextPath(nextUrl, defaultDest));
    } catch {
      notify("Lỗi kết nối máy chủ xác thực — vui lòng thử lại", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regName.trim().length < 2) {
      notify("Vui lòng nhập họ và tên đầy đủ", "error");
      return;
    }
    if (!regPhone.trim()) {
      notify("Vui lòng nhập số điện thoại đăng ký Smember", "error");
      return;
    }
    if (regPassword.length < 6) {
      notify("Mật khẩu phải có tối thiểu 6 ký tự", "error");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      notify("Mật khẩu nhập lại không khớp — vui lòng kiểm tra lại", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          name: regName.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim(),
          password: regPassword,
          dob: regDob,
          isStudent,
          isBusiness,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Đăng ký Smember thất bại", "error");
        return;
      }
      await refreshAuth();
      notify("Đăng ký trở thành SMEMBER thành công! Bạn đã nhận ngay 200 điểm thưởng.");
      router.push(getSafeNextPath(nextUrl, "/"));
    } catch {
      notify("Lỗi kết nối máy chủ xác thực — vui lòng thử lại", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSocialQuickLogin = async (provider: "Google" | "Zalo") => {
    const preset = provider === "Google" ? "svip" : "smem";
    const ok = await switchDemoUser(preset);
    if (ok) {
      notify(
        `Đã kết nối ${provider} — Đăng nhập Smember (${provider === "Google" ? "S-VIP" : "S-Mem"}) thành công!`
      );
      router.push(getSafeNextPath(nextUrl, "/"));
    }
  };

  /* ==================== REGISTER VIEW (EXACT SMEMBER SCREENSHOTS 2 & 3) ==================== */
  if (mode === "register") {
    return (
      <div className="min-h-screen bg-white text-zinc-900 pb-28">
        <div className="max-w-[760px] mx-auto px-5 sm:px-8 pt-7">
          {/* Heading & Register Ant Mascot */}
          <h1 className="text-[26px] sm:text-[32px] font-extrabold text-[#d70018] text-center tracking-tight">
            Đăng ký trở thành SMEMBER
          </h1>
          <div className="flex justify-center mt-3">
            <Link href="/" title="Về trang chủ CellphoneS">
              <img
                src="/images/smember-register-mascot.png"
                alt="Smember S-Ant"
                className="w-[116px] h-auto object-contain"
              />
            </Link>
          </div>

          <p className="text-[13.5px] text-zinc-500 text-center mt-2.5">
            Đăng ký bằng tài khoản mạng xã hội
          </p>

          {/* Social Buttons */}
          <div className="max-w-[440px] mx-auto grid grid-cols-2 gap-3.5 mt-3.5">
            <button
              type="button"
              onClick={() => void handleSocialQuickLogin("Google")}
              className="h-[46px] rounded-[10px] bg-white border border-[#e6e6ea] shadow-[0_2px_10px_rgba(0,0,0,0.04)] hover:border-zinc-300 flex items-center justify-center gap-2.5 text-[14px] font-medium text-zinc-800 cursor-pointer transition"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSocialQuickLogin("Zalo")}
              className="h-[46px] rounded-[10px] bg-white border border-[#e6e6ea] shadow-[0_2px_10px_rgba(0,0,0,0.04)] hover:border-zinc-300 flex items-center justify-center gap-2.5 text-[14px] font-medium text-zinc-800 cursor-pointer transition"
            >
              <ZaloIcon />
              <span>Zalo</span>
            </button>
          </div>

          <p className="text-[13.5px] text-zinc-500 text-center mt-5 mb-6">
            Hoặc điền thông tin sau
          </p>

          {/* Registration Form */}
          <form id="smember-register-form" onSubmit={handleRegisterSubmit} className="space-y-7">
            {/* Section 1: Thông tin cá nhân */}
            <div>
              <h2 className="text-[16px] font-bold text-zinc-900 mb-4">Thông tin cá nhân</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                <div>
                  <label className="block text-[13px] font-semibold text-zinc-900 mb-1.5">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nhập họ và tên"
                    className="w-full h-[46px] px-3.5 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-zinc-900 mb-1.5">
                    Ngày sinh
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={regDob}
                      onChange={(e) => setRegDob(e.target.value)}
                      placeholder="dd/mm/yyyy"
                      onFocus={(e) => {
                        e.currentTarget.type = "date";
                      }}
                      onBlur={(e) => {
                        if (!e.currentTarget.value) e.currentTarget.type = "text";
                      }}
                      className="w-full h-[46px] pl-3.5 pr-10 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                    />
                    <Calendar className="w-[18px] h-[18px] text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-zinc-900 mb-1.5">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Nhập số điện thoại"
                    className="w-full h-[46px] px-3.5 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-zinc-900 mb-1.5">
                    Email <span className="font-normal text-zinc-400">(Không bắt buộc)</span>
                  </label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="Nhập email"
                    className="w-full h-[46px] px-3.5 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                  />
                  <p className="mt-1.5 text-[12px] text-[#15803d] flex items-center gap-1 font-medium">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Hóa đơn VAT khi mua hàng sẽ được gửi qua email này</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: Tạo mật khẩu */}
            <div>
              <h2 className="text-[16px] font-bold text-zinc-900 mb-4">Tạo mật khẩu</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                <div>
                  <label className="block text-[13px] font-semibold text-zinc-900 mb-1.5">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPw ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={72}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Nhập mật khẩu của bạn"
                      className="w-full h-[46px] pl-3.5 pr-11 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label="Hiện/ẩn mật khẩu"
                      className="w-6 h-6 rounded-full bg-zinc-200/80 hover:bg-zinc-300 text-zinc-700 flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showRegPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-zinc-900 mb-1.5">
                    Nhập lại mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      type={showRegConfirmPw ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={72}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu của bạn"
                      className="w-full h-[46px] pl-3.5 pr-11 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirmPw((v) => !v)}
                      aria-label="Hiện/ẩn mật khẩu nhập lại"
                      className="w-6 h-6 rounded-full bg-zinc-200/80 hover:bg-zinc-300 text-zinc-700 flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showRegConfirmPw ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-[12px] text-zinc-600 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                <span>Mật khẩu tối thiểu 6 ký tự, có ít nhất 1 chữ cái và 1 số</span>
              </p>

              <p className="mt-5 text-[13px] text-zinc-800 leading-relaxed">
                Bằng việc Đăng ký, bạn đã đọc và đồng ý với{" "}
                <button
                  type="button"
                  onClick={() => setInfoModal("terms")}
                  className="text-[#2570eb] font-medium hover:underline cursor-pointer"
                >
                  Điều khoản sử dụng
                </button>{" "}
                và{" "}
                <button
                  type="button"
                  onClick={() => setInfoModal("terms")}
                  className="text-[#2570eb] font-medium hover:underline cursor-pointer"
                >
                  Chính sách bảo mật của CellphoneS.
                </button>
              </p>
            </div>

            <div className="border-t border-dashed border-zinc-200" />

            {/* S-Student / S-Teacher Toggle */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="text-[15px] font-bold text-zinc-900">
                  Tôi là Học sinh - sinh viên / Giáo viên - giảng viên
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isStudent}
                  onClick={() => setIsStudent((v) => !v)}
                  className={`w-[42px] h-[24px] rounded-full p-[2px] transition-colors cursor-pointer shrink-0 ${
                    isStudent ? "bg-[#d70018]" : "bg-[#d4d4d8]"
                  }`}
                >
                  <span
                    className={`block w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-transform ${
                      isStudent ? "translate-x-[18px]" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              <div className="rounded-[8px] bg-[#f7f7f8] px-3 py-2 text-[12.5px] text-zinc-700 flex flex-wrap items-center gap-1.5">
                <Gift className="w-4 h-4 text-zinc-600 shrink-0" />
                <span>
                  Nhận thêm ưu đãi tới <strong className="text-zinc-900">700k/sản phẩm</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setInfoModal("student")}
                  className="text-[#2570eb] font-medium hover:underline inline-flex items-center cursor-pointer"
                >
                  Xem chi tiết <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* S-Business Toggle */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="text-[15px] font-bold text-zinc-900">
                  Tôi là Khách hàng Doanh nghiệp
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isBusiness}
                  onClick={() => setIsBusiness((v) => !v)}
                  className={`w-[42px] h-[24px] rounded-full p-[2px] transition-colors cursor-pointer shrink-0 ${
                    isBusiness ? "bg-[#d70018]" : "bg-[#d4d4d8]"
                  }`}
                >
                  <span
                    className={`block w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-transform ${
                      isBusiness ? "translate-x-[18px]" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              <div className="rounded-[8px] bg-[#f7f7f8] px-3 py-2 text-[12.5px] text-zinc-700 flex flex-wrap items-center gap-1.5">
                <Gift className="w-4 h-4 text-zinc-600 shrink-0" />
                <span>
                  Nhận quyền lợi hấp dẫn lên đến{" "}
                  <strong className="text-zinc-900">1 triệu/đơn hàng</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setInfoModal("business")}
                  className="text-[#2570eb] font-medium hover:underline inline-flex items-center cursor-pointer"
                >
                  Xem chi tiết <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Sticky Bottom Action Bar (Exact Smember Register Footer) */}
        <div className="fixed bottom-0 inset-x-0 z-[1050] bg-white border-t border-zinc-200 shadow-[0_-4px_18px_rgba(0,0,0,0.06)] py-3.5 px-4">
          <div className="max-w-[760px] mx-auto grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setMode("login")}
              className="h-[46px] rounded-[8px] bg-white border border-zinc-300 hover:border-zinc-400 text-zinc-900 text-[14.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Quay lại đăng nhập</span>
            </button>
            <button
              type="submit"
              form="smember-register-form"
              disabled={loading}
              className="h-[46px] rounded-[8px] bg-[#d70018] hover:bg-[#b80014] disabled:opacity-60 text-white text-[14.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? "Đang đăng ký..." : "Hoàn tất đăng ký"}</span>
            </button>
          </div>
        </div>

        {infoModal && <SmemberInfoModal kind={infoModal} onClose={() => setInfoModal(null)} />}
      </div>
    );
  }

  /* ==================== LOGIN VIEW (EXACT SMEMBER SCREENSHOT 1) ==================== */
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Brand & Smember Benefits Column (#f7f7f9) */}
      <div className="bg-[#f7f7f9] flex flex-col items-center justify-center px-6 sm:px-10 py-8 lg:py-10">
        {/* Top Dual Red Brand Logos */}
        <div className="flex items-center justify-center gap-3.5">
          <Link
            href="/"
            className="h-[44px] px-4 rounded-[4px] bg-[#d70018] hover:bg-[#be0015] text-white inline-flex items-center gap-1.5 shadow-xs transition"
            title="Quay lại trang chủ CellphoneS"
          >
            <span className="text-[20px] font-extrabold tracking-tight leading-none">
              cellphone
            </span>
            <span className="inline-flex items-center justify-center w-[21px] h-[22px] border-[1.8px] border-white rounded-[3px] text-[14px] font-black leading-none">
              S
            </span>
          </Link>
          <Link
            href="/bao-hanh"
            className="h-[44px] px-4 rounded-[4px] bg-[#d70018] hover:bg-[#be0015] text-white inline-flex items-center shadow-xs transition"
            title="Hệ thống sửa chữa & bảo hành Điện Thoại Vui"
          >
            <span className="text-[19px] font-extrabold tracking-tight leading-none">
              dienthoaivui
            </span>
          </Link>
        </div>

        {/* Heading */}
        <div className="text-center mt-5 max-w-[540px]">
          <h2 className="text-[21px] sm:text-[23px] font-normal text-zinc-900 leading-snug">
            Nhập hội khách hàng thành viên{" "}
            <span className="font-extrabold text-[#d70018] text-[25px] sm:text-[28px] tracking-tight">
              SMEMBER
            </span>
          </h2>
          <p className="text-[19px] sm:text-[21px] font-normal text-zinc-900 mt-1">
            Để không bỏ lỡ các ưu đãi hấp dẫn từ CellphoneS
          </p>
        </div>

        {/* Signature Red 4-Corner Bracket Benefit Card */}
        <div className="relative w-full max-w-[520px] mt-5 rounded-[20px] bg-gradient-to-b from-[#fbfbfc] to-[#e9eaee] px-6 sm:px-7 py-5">
          {/* 4 Exact Red Corner L-Brackets */}
          <span className="pointer-events-none absolute top-0 left-0 w-[56px] h-[54px] border-t-[3.5px] border-l-[3.5px] border-[#d70018] rounded-tl-[20px]" />
          <span className="pointer-events-none absolute top-0 right-0 w-[56px] h-[54px] border-t-[3.5px] border-r-[3.5px] border-[#d70018] rounded-tr-[20px]" />
          <span className="pointer-events-none absolute bottom-0 left-0 w-[56px] h-[54px] border-b-[3.5px] border-l-[3.5px] border-[#d70018] rounded-bl-[20px]" />
          <span className="pointer-events-none absolute bottom-0 right-0 w-[56px] h-[54px] border-b-[3.5px] border-r-[3.5px] border-[#d70018] rounded-br-[20px]" />

          <ul className="space-y-3 text-[13.5px] text-zinc-800 leading-snug">
            {SMEMBER_BENEFITS.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <RedGiftIcon />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setInfoModal("policy")}
              className="text-[13.5px] font-medium text-[#d70018] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>Xem chi tiết chính sách ưu đãi Smember</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official Smember Ant Mascot with Floating Vouchers */}
        <div className="w-full max-w-[410px] mt-3 flex justify-center">
          <img
            src="/images/smember-login-mascot.png"
            alt="Smember S-Ant Quà tặng & Voucher"
            className="w-full h-auto object-contain select-none mix-blend-multiply"
          />
        </div>
      </div>

      {/* Right Login Form Column (Pure White) */}
      <div className="bg-white flex flex-col items-center justify-center px-6 sm:px-12 py-10">
        <div className="w-full max-w-[430px]">
          <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#d70018] text-center mb-8 tracking-tight">
            Đăng nhập SMEMBER
          </h1>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-[13.5px] font-semibold text-zinc-900 mb-1.5">
                Số điện thoại
              </label>
              <input
                type="text"
                required
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="Nhập số điện thoại của bạn"
                className="w-full h-[46px] px-3.5 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[13.5px] font-semibold text-zinc-900 mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  type={showLoginPw ? "text" : "password"}
                  required
                  maxLength={72}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu của bạn"
                  className="w-full h-[46px] pl-3.5 pr-11 rounded-[8px] border border-[#e4e4e7] text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#d70018] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  aria-label="Hiện/ẩn mật khẩu"
                  className="w-6 h-6 rounded-full bg-zinc-200/80 hover:bg-zinc-300 text-zinc-700 flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showLoginPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[46px] mt-2 rounded-[8px] bg-[#d70018] hover:bg-[#b80014] disabled:opacity-60 text-white text-[15px] font-bold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? "Đang đăng nhập..." : "Đăng nhập"}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setInfoModal("forgot")}
                className="text-[14px] font-medium text-[#2570eb] hover:underline cursor-pointer"
              >
                Quên mật khẩu?
              </button>
            </div>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 h-px bg-[#e4e4e7]" />
            <span className="text-[13px] text-zinc-500">Hoặc đăng nhập bằng</span>
            <div className="flex-1 h-px bg-[#e4e4e7]" />
          </div>

          {/* Google & Zalo Buttons */}
          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => void handleSocialQuickLogin("Google")}
              className="h-[46px] rounded-[10px] bg-white border border-[#e6e6ea] shadow-[0_2px_10px_rgba(0,0,0,0.04)] hover:border-zinc-300 flex items-center justify-center gap-2.5 text-[14px] font-medium text-zinc-800 cursor-pointer transition"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSocialQuickLogin("Zalo")}
              className="h-[46px] rounded-[10px] bg-white border border-[#e6e6ea] shadow-[0_2px_10px_rgba(0,0,0,0.04)] hover:border-zinc-300 flex items-center justify-center gap-2.5 text-[14px] font-medium text-zinc-800 cursor-pointer transition"
            >
              <ZaloIcon />
              <span>Zalo</span>
            </button>
          </div>

          {/* Register Link */}
          <p className="mt-10 text-center text-[14px] text-zinc-500">
            Bạn chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={() => setMode("register")}
              className="text-[#d70018] font-bold hover:underline cursor-pointer"
            >
              Đăng ký ngay
            </button>
          </p>

          {/* CellphoneS & DienThoaiVui Footer Note */}
          <div className="mt-7 text-center text-[13px] text-zinc-500 leading-relaxed">
            <p>Mua sắm, sửa chữa tại</p>
            <p>
              <Link href="/" className="text-[#d70018] font-bold hover:underline">
                cellphones.com.vn
              </Link>{" "}
              và{" "}
              <Link href="/bao-hanh" className="text-[#d70018] font-bold hover:underline">
                dienthoaivui.com.vn
              </Link>
            </p>
          </div>

          {/* Subtle Capstone Quick Demo Strip (S-VIP / S-Mem / Admin) */}
          <div className="mt-7 pt-4 border-t border-zinc-100 text-center space-y-2">
            <p className="text-[11px] text-zinc-400">
              Đăng nhập nhanh tài khoản Demo (mật khẩu mặc định <code className="text-zinc-600">123456</code>):
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={async () => {
                  const ok = await switchDemoUser("svip");
                  if (ok) router.push(getSafeNextPath(nextUrl, "/"));
                }}
                className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-[#fbe6e8] hover:text-[#d70018] text-zinc-700 font-semibold cursor-pointer transition"
              >
                S-VIP (0988123456)
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await switchDemoUser("smem");
                  if (ok) router.push(getSafeNextPath(nextUrl, "/"));
                }}
                className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-[#fbe6e8] hover:text-[#d70018] text-zinc-700 font-semibold cursor-pointer transition"
              >
                S-Mem (0912345678)
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await switchDemoUser("admin");
                  if (ok) router.push("/admin");
                }}
                className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-[#fbe6e8] hover:text-[#d70018] text-zinc-700 font-semibold cursor-pointer transition"
              >
                Admin AI
              </button>
            </div>
          </div>
        </div>
      </div>

      {infoModal && <SmemberInfoModal kind={infoModal} onClose={() => setInfoModal(null)} />}
    </div>
  );
}

function SmemberInfoModal({
  kind,
  onClose,
}: {
  kind: "policy" | "forgot" | "student" | "business" | "terms";
  onClose: () => void;
}) {
  const content: Record<typeof kind, { title: string; body: string }> = {
    policy: {
      title: "Chính sách ưu đãi thành viên SMEMBER",
      body: "Thành viên Smember được tích điểm trên mọi đơn hàng tại CellphoneS & Điện Thoại Vui: S-New (mới đăng ký), S-Mem (từ 15 triệu — giảm thêm 1% & freeship), S-VIP (từ 50 triệu — giảm thêm đến 3%–5%, tặng voucher sinh nhật đến 500.000đ và trợ giá thu cũ đổi mới đến 1 triệu đồng).",
    },
    forgot: {
      title: "Khôi phục mật khẩu SMEMBER",
      body: "Để đặt lại mật khẩu, quý khách vui lòng liên hệ tổng đài miễn phí 1800.2097 hoặc đăng nhập nhanh bằng tài khoản Demo (SĐT: 0988123456 / 0912345678 — Mật khẩu: 123456).",
    },
    student: {
      title: "Ưu đãi S-Student & S-Teacher",
      body: "Học sinh, sinh viên, giáo viên & giảng viên sau khi xác thực thẻ trường được giảm thêm đến 10% (tối đa 700.000đ/sản phẩm) khi mua Laptop, Tablet, Điện thoại và Phụ kiện học tập tại CellphoneS.",
    },
    business: {
      title: "Đặc quyền Khách hàng Doanh nghiệp (S-Business)",
      body: "Doanh nghiệp mua sắm số lượng lớn tại CellphoneS được chiết khấu đến 8% (lên đến 1 triệu/đơn hàng), xuất hóa đơn VAT điện tử tự động và hỗ trợ công nợ linh hoạt.",
    },
    terms: {
      title: "Điều khoản sử dụng & Chính sách bảo mật CellphoneS",
      body: "CellphoneS cam kết bảo mật tuyệt đối thông tin cá nhân, số điện thoại và lịch sử mua sắm của thành viên Smember theo chuẩn mã hóa hiện đại, chỉ sử dụng để xuất hóa đơn VAT, kích hoạt bảo hành điện tử và gửi ưu đãi thành viên.",
    },
  };

  return (
    <div
      className="fixed inset-0 z-[1300] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[16px] max-w-md w-full p-5 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold text-[#d70018]">{content[kind].title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[13.5px] text-zinc-700 leading-relaxed">{content[kind].body}</p>
        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] bg-[#d70018] text-white text-xs font-bold cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center text-sm text-zinc-500">
          Đang tải trang đăng nhập SMEMBER...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
