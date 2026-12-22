"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  ChevronDown,
  LayoutGrid,
  MapPin,
  Mic,
  PackageSearch,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  UserCircle,
  BarChart3,
  LogOut,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { getSmemberTierLabel } from "@/lib/format";
import { CPS_MEDIA } from "@/data/cellphones-media";

const NAV_CATEGORIES = [
  { slug: "dien-thoai", label: "Điện thoại" },
  { slug: "laptop", label: "Laptop" },
  { slug: "may-tinh-bang", label: "Máy tính bảng" },
  { slug: "am-thanh", label: "Âm thanh, Tai nghe" },
  { slug: "dong-ho", label: "Đồng hồ thông minh" },
  { slug: "phu-kien", label: "Phụ kiện sạc & ốp" },
];

export function Header() {
  const router = useRouter();
  const {
    user,
    switchDemoUser,
    logout,
    cartCount,
    selectedCity,
    setSelectedCity,
    setVisualSearchOpen,
    openAiWithPrompt,
    notify,
  } = useApp();

  const [query, setQuery] = useState("");
  const [catOpen, setCatOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCatOpen(false);
        setCityOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/tim-kiem?q=${encodeURIComponent(q)}`);
  };

  const handleVoiceSearch = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      openAiWithPrompt("Tầm 15 triệu tư vấn máy pin trâu chụp ảnh đẹp");
      notify("Trình duyệt chưa hỗ trợ mic trực tiếp — đã mở S-Ant AI hỗ trợ tư vấn!", "info");
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onstart: () => void;
        onend: () => void;
        onerror: () => void;
        onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
        start: () => void;
      };
      rec.lang = "vi-VN";
      rec.interimResults = false;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => {
        setListening(false);
        notify("Không thu được giọng nói — bạn có thể gõ tự nhiên trên thanh tìm kiếm", "info");
      };
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        if (spoken) {
          setQuery(spoken);
          router.push(`/tim-kiem?q=${encodeURIComponent(spoken)}`);
        }
      };
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <header ref={dropdownRef} className="fixed top-0 left-0 right-0 z-[1000] text-white shadow-[0_2px_10px_rgba(0,0,0,0.08)]">
      {/* Row 1: Top Announcement Strip (#071011 + #FFFDBC) */}
      <div className="bg-[#071011] h-7 flex items-center justify-center px-3 text-[12px] font-semibold text-[#FFFDBC]">
        <Link href="/#flash-sale" className="flex items-center gap-2 hover:underline truncate">
          <span className="inline-block w-2 h-2 rounded-full bg-[#FFFDBC] shadow-[0_0_6px_#FFFDBC] cps-pulse-dot" />
          <span>Xả kho giảm toàn bộ đến 90% - Mua ngay! • Tích hợp 10 tính năng AI Tư vấn & Định giá Thu cũ</span>
        </Link>
      </div>

      {/* Exact CellphoneS Red Gradient Wrapper (Rows 2 & 3 ONLY so gradient starts fresh at #e45464) */}
      <div className="cps-header-gradient">
        {/* Row 2: USP Ticker & Utility Links */}
        <div className="cps-container hidden md:flex items-center justify-between h-[26px] text-[11px] text-white/95">
          <div className="flex items-center gap-2.5 truncate">
            <span className="flex items-center gap-1">
              <RefreshCw className="w-3 h-3" /> Thu cũ giá ngon - <strong>AI định giá qua ảnh</strong>
            </span>
            <span className="text-white/45">•</span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Sản phẩm <strong>Chính hãng - Xuất VAT đầy đủ</strong>
            </span>
            <span className="text-white/45">•</span>
            <span>Giao nhanh <strong>2 Giờ</strong> - Miễn phí đơn 300K</span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/thu-cu-doi-moi" className="hover:underline flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#FFFDBC]" /> Thu cũ AI
            </Link>
            <span className="text-white/40">|</span>
            <Link href="/bao-hanh" className="hover:underline flex items-center gap-1">
              <Store className="w-3 h-3" /> Bảo hành &amp; Cửa hàng
            </Link>
            <span className="text-white/40">|</span>
            <Link href="/tra-cuu-don-hang" className="hover:underline flex items-center gap-1">
              <PackageSearch className="w-3 h-3" /> Tra cứu đơn hàng
            </Link>
            <span className="text-white/40">|</span>
            <a href="tel:18002097" className="hover:underline flex items-center gap-1 font-semibold">
              <Phone className="w-3 h-3" /> 1800 2097
            </a>
          </div>
        </div>

        {/* Row 3: Main CellphoneS Red Bar */}
        <div className="cps-container h-[72px] flex items-center gap-2.5 md:gap-3.5">
          {/* Authentic CellphoneS Logo */}
          <Link href="/" className="flex items-center shrink-0 group" aria-label="CellphoneS Trang chủ">
            <img
              src={CPS_MEDIA.logoDesktop}
              alt="CellphoneS"
              referrerPolicy="no-referrer"
              className="hidden sm:block h-8 w-auto object-contain group-hover:opacity-95 transition"
            />
            <img
              src={CPS_MEDIA.logoMobile}
              alt="CellphoneS"
              referrerPolicy="no-referrer"
              className="block sm:hidden h-8 w-8 object-contain"
            />
          </Link>

          {/* Danh mục Button (exact 8px radius, #e45464 bg) */}
          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => {
                setCatOpen((v) => !v);
                setCityOpen(false);
                setAccountOpen(false);
              }}
              className="h-10 px-4 rounded-[8px] bg-[#e45464] hover:bg-[#d70018] transition flex items-center gap-1.5 text-[14px] font-medium cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Danh mục</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {catOpen && (
              <div className="absolute left-0 top-12 w-60 bg-white text-zinc-900 rounded-[12px] shadow-xl border border-zinc-100 py-2 z-50">
                {NAV_CATEGORIES.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/tim-kiem?category=${c.slug}`}
                    onClick={() => setCatOpen(false)}
                    className="flex items-center justify-between px-4 py-2.5 text-sm font-medium hover:bg-[#fbe6e8] hover:text-[#d70018]"
                  >
                    <span>{c.label}</span>
                    <span className="text-zinc-400">›</span>
                  </Link>
                ))}
                <div className="border-t border-zinc-100 my-1" />
                <Link
                  href="/thu-cu-doi-moi"
                  onClick={() => setCatOpen(false)}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#d70018] hover:bg-[#fbe6e8]"
                >
                  <Sparkles className="w-4 h-4" /> AI Thu cũ đổi mới qua ảnh
                </Link>
                <Link
                  href="/so-sanh"
                  onClick={() => setCatOpen(false)}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#2570eb] hover:bg-[#dbe8fe]/50"
                >
                  <Sparkles className="w-4 h-4" /> AI So sánh & Fit Score
                </Link>
              </div>
            )}
          </div>

          {/* Location Picker (exact 8px radius, #e45464 bg) */}
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                setCityOpen((v) => !v);
                setCatOpen(false);
                setAccountOpen(false);
              }}
              className="h-10 px-4 rounded-[8px] bg-[#e45464] hover:bg-[#d70018] transition flex items-center gap-1.5 text-[14px] font-medium cursor-pointer shrink-0"
            >
              <MapPin className="w-4 h-4" />
              <span className="max-w-[92px] truncate">{selectedCity}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {cityOpen && (
              <div className="absolute left-0 top-12 w-48 bg-white text-zinc-900 rounded-[12px] shadow-xl border border-zinc-100 py-1.5 z-50">
                {(["Hà Nội", "Hồ Chí Minh", "Đà Nẵng"] as const).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      setSelectedCity(city);
                      setCityOpen(false);
                      notify(`Đang xem giá và tồn kho tại ${city}`, "info");
                    }}
                    className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between hover:bg-zinc-50 cursor-pointer ${
                      selectedCity === city ? "font-bold text-[#d70018] bg-[#fbe6e8]/50" : ""
                    }`}
                  >
                    <span>{city}</span>
                    {selectedCity === city && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* White Rounded Search Input (exact 8px radius, #cfcfd3 placeholder) + AI Voice & Visual Search */}
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Bạn muốn mua gì hôm nay?"
              className="w-full h-10 pl-9 pr-20 rounded-[8px] bg-white text-zinc-900 text-[14px] placeholder:text-[#a1a1aa] focus:outline-none focus:ring-2 focus:ring-[#FFFDBC]"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                onClick={handleVoiceSearch}
                title="Tìm kiếm bằng giọng nói AI"
                className={`p-1.5 rounded-[8px] transition cursor-pointer ${
                  listening
                    ? "bg-[#d70018] text-white animate-pulse"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-[#d70018]"
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setVisualSearchOpen(true)}
                title="Tìm sản phẩm bằng hình ảnh (AI Visual Search)"
                className="p-1.5 rounded-[8px] text-zinc-500 hover:bg-zinc-100 hover:text-[#d70018] transition cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Admin Quick Link when logged in as ADMIN (normalized 8px radius) */}
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className="hidden sm:flex h-10 px-3 rounded-[8px] bg-[#071011] text-[#FFFDBC] hover:bg-zinc-900 transition items-center gap-1.5 text-[12px] font-bold shrink-0"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Admin AI</span>
            </Link>
          )}

          {/* Giỏ hàng (Exact CellphoneS label-left, icon-right order + 8px radius) */}
          <Link
            href="/gio-hang"
            className="h-10 px-2.5 md:px-3 rounded-[8px] hover:bg-white/15 transition flex items-center gap-2 text-[14px] font-medium shrink-0 relative"
          >
            <span className="hidden sm:inline">Giỏ hàng</span>
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFFDBC] text-[#d70018] text-[10px] font-extrabold flex items-center justify-center shadow">
                  {cartCount}
                </span>
              )}
            </div>
          </Link>

          {/* Đăng nhập / Smember (Exact CellphoneS label-left, icon-right order + 8px radius, #e45464 bg) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAccountOpen((v) => !v);
                setCatOpen(false);
                setCityOpen(false);
              }}
              className="h-10 px-3.5 rounded-[8px] bg-[#e45464] hover:bg-[#d70018] transition flex items-center gap-2 text-[14px] font-medium cursor-pointer shrink-0"
            >
              <span className="hidden sm:inline max-w-[115px] truncate">
                {user
                  ? user.role === "ADMIN"
                    ? "Admin"
                    : user.name.split("(")[0].trim().split(" ").slice(-2).join(" ")
                  : "Đăng nhập"}
              </span>
              <UserCircle className="w-5 h-5" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 top-12 w-72 bg-white text-zinc-900 rounded-[12px] shadow-2xl border border-zinc-100 p-3 z-50">
                {user ? (
                  <div className="pb-2.5 mb-2.5 border-b border-zinc-100">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm truncate">{user.name}</p>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#dbe8fe] text-[#1e478a]">
                        {user.role === "ADMIN" ? "ADMIN" : getSmemberTierLabel(user.smemberTier)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">{user.email}</p>
                    <p className="text-xs text-[#d70018] font-semibold mt-1">
                      Điểm Smember: {user.smemberPoints.toLocaleString("vi-VN")} điểm
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      {user.role === "ADMIN" ? (
                        <Link
                          href="/admin"
                          onClick={() => setAccountOpen(false)}
                          className="flex-1 text-center py-1.5 rounded-[8px] bg-[#d70018] text-white text-xs font-bold hover:bg-[#990011]"
                        >
                          Mở Admin AI Hub
                        </Link>
                      ) : (
                        <Link
                          href="/tra-cuu-don-hang"
                          onClick={() => setAccountOpen(false)}
                          className="flex-1 text-center py-1.5 rounded-[8px] bg-zinc-100 text-zinc-800 text-xs font-semibold hover:bg-zinc-200"
                        >
                          Đơn hàng của tôi
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await logout();
                          setAccountOpen(false);
                        }}
                        className="px-2.5 py-1.5 rounded-[8px] border border-zinc-200 text-xs text-zinc-600 hover:bg-zinc-100 flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Thoát
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pb-2.5 mb-2.5 border-b border-zinc-100">
                    <p className="text-xs text-zinc-500 mb-2">
                      Đăng nhập Smember để giảm thêm đến 3% và tích điểm đổi quà.
                    </p>
                    <Link
                      href="/dang-nhap"
                      onClick={() => setAccountOpen(false)}
                      className="block w-full text-center py-2 rounded-[8px] cps-cta-gradient text-white text-xs font-bold"
                    >
                      Đăng nhập / Đăng ký Smember
                    </Link>
                  </div>
                )}

                {/* Quick Demo Switcher phục vụ bảo vệ đồ án */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400 mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#d70018]" /> Chuyển nhanh Demo bảo vệ
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await switchDemoUser("svip");
                        setAccountOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-[8px] bg-[#dbe8fe]/60 hover:bg-[#dbe8fe] text-xs font-semibold text-[#1e478a] flex items-center justify-between cursor-pointer"
                    >
                      <span>Khách hàng S-VIP (Giảm 3%)</span>
                      <Store className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await switchDemoUser("admin");
                        setAccountOpen(false);
                        if (ok) router.push("/admin");
                      }}
                      className="w-full text-left px-3 py-2 rounded-[8px] bg-[#fbe6e8] hover:bg-[#f3b0b7]/60 text-xs font-semibold text-[#990011] flex items-center justify-between cursor-pointer"
                    >
                      <span>Quản trị viên (Mở Admin AI BI)</span>
                      <BarChart3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
