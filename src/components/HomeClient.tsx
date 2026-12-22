"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Bot,
  Camera,
  ChevronLeft,
  ChevronRight,
  Gift,
  GraduationCap,
  Laptop,
  Play,
  RefreshCw,
  Scale,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import type { PersonaKey, ProductRecord } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { useApp } from "@/components/AppProvider";
import { computeFitScores } from "@/lib/ai/algorithms";
import { getSmemberTierLabel } from "@/lib/format";
import { CPS_MEDIA } from "@/data/cellphones-media";

export function HomeClient({ products }: { products: ProductRecord[] }) {
  const { user, wishlistIds, switchDemoUser, openAiWithPrompt, setVisualSearchOpen } = useApp();

  // Hero slider state
  const [activeSlide, setActiveSlide] = useState(0);

  // Quick category strip & Deal Sốc sub-category horizontal scroll refs
  const quickStripRef = useRef<HTMLDivElement>(null);
  const dealSubRef = useRef<HTMLDivElement>(null);
  const [quickPage, setQuickPage] = useState(0);

  // Flash Sale & Hot Sale Cuối Tuần state
  const [flashTab, setFlashTab] = useState<"flash" | "weekend">("flash");
  const [flashSlot, setFlashSlot] = useState<"18/12" | "19/12" | "20/12">("19/12");
  const [hotSaleCat, setHotSaleCat] = useState<"phone-tablet" | "acc-health">("phone-tablet");
  const [flashOffset, setFlashOffset] = useState(0);
  const [countdown, setCountdown] = useState({ d: 0, h: 9, m: 28, s: 24 });

  // Gợi ý cho bạn carousel offset
  const [suggestOffset, setSuggestOffset] = useState(0);

  // Deal Sốc / Hot Trend / Hàng mới về state
  const [dealTab, setDealTab] = useState<"deal" | "hot" | "new">("deal");
  const [dealCat, setDealCat] = useState<string>("phu-kien");
  const [dealSub, setDealSub] = useState<string>("all");
  const [dealOffset, setDealOffset] = useState(0);

  // Phone / Tablet shelf state
  const [mobileTab, setMobileTab] = useState<"dien-thoai" | "may-tinh-bang">("dien-thoai");
  const [selectedBrand, setSelectedBrand] = useState<string>("all");
  const [selectedNeed, setSelectedNeed] = useState<string>("all");
  const [activePersona, setActivePersona] = useState<PersonaKey | null>(null);

  // Laptop shelf state
  const [laptopBrand, setLaptopBrand] = useState<string>("all");

  // Watch / Audio shelf state
  const [extraTab, setExtraTab] = useState<"dong-ho" | "am-thanh" | "phu-kien">("dong-ho");

  // Playable Promo Video Modal
  const [playingVideo, setPlayingVideo] = useState<(typeof CPS_MEDIA.promoVideos)[number] | null>(null);

  useEffect(() => {
    const slideTimer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % CPS_MEDIA.heroSlides.length);
    }, 5200);
    return () => clearInterval(slideTimer);
  }, []);

  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown((prev) => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { ...prev, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { ...prev, h: prev.h - 1, m: 59, s: 59 };
        return { d: 1, h: 22, m: 49, s: 45 };
      });
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  // Flash Sale vs Hot Sale Cuối Tuần product lists
  const flashPool = useMemo(() => {
    if (flashTab === "flash") {
      const flagged = products.filter((p) => p.isFlashSale);
      // Sắp xếp ưu tiên đúng nhóm Flash Sale đa dạng (Logitech, Sigma, Halio, Xiaomi 17T Pro, Anker)
      const preferredOrder = [
        "prod-logitech-pro-x3",
        "prod-sigma-lens",
        "prod-halio-mask",
        "prod-xiaomi-15t-pro",
        "prod-anker-nano-45w",
        "prod-anker-powerbank-165w",
        "prod-iphone-18-pro",
      ];
      return [...flagged].sort((a, b) => {
        const ia = preferredOrder.indexOf(a.id);
        const ib = preferredOrder.indexOf(b.id);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
    }

    // Tab HOT SALE CUỐI TUẦN
    if (hotSaleCat === "phone-tablet") {
      const preferred = [
        "prod-galaxy-s25-plus",
        "prod-galaxy-s25-ultra",
        "prod-galaxy-s25-edge",
        "prod-ipad-a16",
        "prod-xiaomi-15t-pro",
        "prod-iphone-17-pro",
        "prod-iphone-18-pro-max",
      ];
      const list = products.filter(
        (p) => p.categorySlug === "dien-thoai" || p.categorySlug === "may-tinh-bang"
      );
      return [...list].sort((a, b) => {
        const ia = preferred.indexOf(a.id);
        const ib = preferred.indexOf(b.id);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
    }

    return products.filter(
      (p) => p.categorySlug === "phu-kien" || p.categorySlug === "am-thanh" || p.categorySlug === "dong-ho"
    );
  }, [products, flashTab, hotSaleCat]);

  const visibleFlashProducts = useMemo(() => {
    if (flashPool.length <= 5) return flashPool;
    const start = flashOffset % flashPool.length;
    const out: ProductRecord[] = [];
    for (let i = 0; i < 5; i++) {
      out.push(flashPool[(start + i) % flashPool.length]);
    }
    return out;
  }, [flashPool, flashOffset]);

  // Gợi ý cho bạn (AI Personalized Feed ưu tiên theo Wishlist/Flagship/Phụ kiện đi kèm)
  const suggestedPool = useMemo(() => {
    const preferred = [
      "prod-belkin-50w",
      "prod-anker-nano-45w",
      "prod-anker-prime-100w",
      "prod-iphone-17-pro",
      "prod-iphone-18-pro-max",
      "prod-airpods-4-anc",
      "prod-mophie-45w",
    ];
    return [...products]
      .sort((a, b) => {
        const aWish = wishlistIds.includes(a.id) ? -100 : 0;
        const bWish = wishlistIds.includes(b.id) ? -100 : 0;
        const ia = preferred.indexOf(a.id);
        const ib = preferred.indexOf(b.id);
        return aWish + (ia === -1 ? 50 : ia) - (bWish + (ib === -1 ? 50 : ib));
      })
      .slice(0, 8);
  }, [products, wishlistIds]);

  const visibleSuggested = useMemo(() => {
    if (suggestedPool.length <= 5) return suggestedPool;
    const start = suggestOffset % suggestedPool.length;
    const out: ProductRecord[] = [];
    for (let i = 0; i < 5; i++) {
      out.push(suggestedPool[(start + i) % suggestedPool.length]);
    }
    return out;
  }, [suggestedPool, suggestOffset]);

  // Deal Sốc / Hot Trend / Hàng mới về Pool
  const dealPool = useMemo(() => {
    let list = [...products];
    if (dealCat === "phu-kien") {
      list = list.filter((p) => p.categorySlug === "phu-kien");
    } else if (dealCat === "am-thanh-dong-ho") {
      list = list.filter((p) => p.categorySlug === "am-thanh" || p.categorySlug === "dong-ho");
    } else if (dealCat === "dien-thoai") {
      list = list.filter((p) => p.categorySlug === "dien-thoai");
    } else if (dealCat === "may-tinh-bang") {
      list = list.filter((p) => p.categorySlug === "may-tinh-bang");
    } else if (dealCat === "laptop" || dealCat === "pc") {
      list = list.filter((p) => p.categorySlug === "laptop");
    } else if (dealCat === "gia-dung") {
      list = list.filter((p) => p.categorySlug === "phu-kien" || p.brandSlug === "halio");
    }

    if (dealSub !== "all" && dealCat === "phu-kien") {
      const subMatches = list.filter((p) => {
        const n = p.name.toLowerCase();
        if (dealSub === "cu-cap") return n.includes("sạc") && !n.includes("dự phòng");
        if (dealSub === "chuot") return n.includes("chuột") || n.includes("bàn phím");
        if (dealSub === "sac-du-phong") return n.includes("dự phòng");
        if (dealSub === "apple") return p.needTags.includes("Phụ kiện Apple") || n.includes("iphone") || n.includes("apple");
        if (dealSub === "camera") return n.includes("camera") || n.includes("lens") || n.includes("sigma");
        if (dealSub === "op-lung") return n.includes("ốp") || n.includes("bao da");
        if (dealSub === "dan-man-hinh") return n.includes("dán") || n.includes("kính");
        if (dealSub === "tien-ich") return n.includes("mặt nạ") || n.includes("halio") || n.includes("cáp");
        return true;
      });
      if (subMatches.length > 0) list = subMatches;
    }

    const effPrice = (p: ProductRecord) =>
      p.isFlashSale && p.flashSalePrice ? Math.min(p.flashSalePrice, p.basePrice) : p.basePrice;

    if (dealTab === "hot") {
      list.sort((a, b) => b.ratingCount - a.ratingCount);
    } else if (dealTab === "new") {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      list.sort((a, b) => {
        const da = a.originalPrice > 0 ? (a.originalPrice - effPrice(a)) / a.originalPrice : 0;
        const db = b.originalPrice > 0 ? (b.originalPrice - effPrice(b)) / b.originalPrice : 0;
        return db - da;
      });
    }
    return list.length > 0 ? list : products.slice(0, 5);
  }, [products, dealTab, dealCat, dealSub]);

  const visibleDealProducts = useMemo(() => {
    if (dealPool.length <= 5) return dealPool;
    const start = dealOffset % dealPool.length;
    const out: ProductRecord[] = [];
    for (let i = 0; i < 5; i++) {
      out.push(dealPool[(start + i) % dealPool.length]);
    }
    return out;
  }, [dealPool, dealOffset]);

  // Phone / Tablet shelf
  const mobileShelfProducts = useMemo(() => {
    let list = products.filter((p) => p.categorySlug === mobileTab);
    if (selectedBrand !== "all") list = list.filter((p) => p.brandSlug === selectedBrand);
    if (selectedNeed !== "all") list = list.filter((p) => p.needTags.includes(selectedNeed));
    return list.slice(0, 8);
  }, [products, mobileTab, selectedBrand, selectedNeed]);

  // Laptop shelf
  const laptopProducts = useMemo(() => {
    let list = products.filter((p) => p.categorySlug === "laptop");
    if (laptopBrand !== "all") list = list.filter((p) => p.brandSlug === laptopBrand);
    return list.slice(0, 4);
  }, [products, laptopBrand]);

  // Watch / Audio / Accessory shelf
  const extraProducts = useMemo(
    () => products.filter((p) => p.categorySlug === extraTab).slice(0, 5),
    [products, extraTab]
  );

  const slide = CPS_MEDIA.heroSlides[activeSlide];
  const pad2 = (n: number) => String(n).padStart(2, "0");

  const scrollQuickStripTo = (targetPage: number, totalDots: number) => {
    const clamped = Math.max(0, Math.min(totalDots - 1, targetPage));
    setQuickPage(clamped);
    const el = quickStripRef.current;
    if (el) {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const targetLeft = totalDots > 1 ? (maxScroll * clamped) / (totalDots - 1) : 0;
      el.scrollTo({ left: targetLeft, behavior: "smooth" });
    }
  };

  const stepQuickStrip = (dir: number) => {
    const el = quickStripRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const nextLeft = Math.max(0, Math.min(maxScroll, el.scrollLeft + dir * Math.max(280, el.clientWidth * 0.72)));
    el.scrollTo({ left: nextLeft, behavior: "smooth" });
  };

  const stepDealSubStrip = (dir: number) => {
    const el = dealSubRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 280, behavior: "smooth" });
  };

  return (
    <div className="cps-container py-3 space-y-5">
      {/* ================= 1. ABOVE-THE-FOLD 3-COLUMN HERO (EXACT 224 | 736 | 224) ================= */}
      <section className="grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)_224px] gap-2.5 items-stretch">
        {/* Left 12-item Category Sidebar (rounded-[12px], cps-shadow-200, aligned flush height) */}
        <aside className="hidden lg:flex flex-col justify-between bg-white rounded-[12px] cps-shadow-200 py-1.5 overflow-hidden">
          {CPS_MEDIA.sidebarCategories.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="flex items-center justify-between min-h-[41px] px-3 text-[12px] font-semibold text-[#2b2b30] hover:bg-[#f2f2f3] hover:text-[#d70018] transition-colors group"
            >
              <span className="flex items-center gap-2 min-w-0">
                <img
                  src={item.icon}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 object-contain shrink-0"
                />
                <span className="truncate">{item.label}</span>
                {"badge" in item && item.badge && (
                  <span className="px-1.5 py-0.2 rounded-[4px] bg-[#d70018] text-white text-[9px] font-bold shrink-0">
                    {item.badge}
                  </span>
                )}
              </span>
              <ChevronRight className="w-4 h-4 text-[#52525b] group-hover:text-[#d70018] shrink-0" />
            </Link>
          ))}
        </aside>

        {/* Center Hero Column: Top-Tabbed Banner Slider (exact #f2f2f3 active tab + white inner frame) + 3 Sub-Banners */}
        <div className="flex flex-col gap-2.5 min-w-0 h-full">
          <div className="flex-1 bg-white rounded-[12px] cps-shadow-200 overflow-hidden flex flex-col">
            {/* Exact CellphoneS Scrollable Top Tab Strip (4.25 visible tabs with 5th peeking cleanly) */}
            <div className="flex items-stretch overflow-x-auto no-scrollbar px-1.5 pt-1.5 pb-1 gap-1 bg-white">
              {CPS_MEDIA.heroSlides.map((s, idx) => {
                const active = idx === activeSlide;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`w-[44%] sm:w-[23.5%] shrink-0 h-[44px] px-2 text-center transition cursor-pointer flex flex-col items-center justify-center rounded-[8px] ${
                      active
                        ? "bg-[#f2f2f3] text-[#18181b] font-bold"
                        : "bg-white text-[#71717a] hover:bg-zinc-50"
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate max-w-full leading-tight">
                      {s.tabTitle}
                    </div>
                    <div className="text-[10px] text-[#71717a] truncate max-w-full mt-0.5 leading-tight">
                      {s.tabSub}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Real 1036x450 CellphoneS Promo Banner inside White Inner Frame */}
            <div className="px-2 pb-2 bg-white flex-1 flex items-center">
              <div className="relative aspect-[1036/450] w-full rounded-[8px] border border-zinc-100 overflow-hidden bg-zinc-100 group">
                <Link href={slide.href} className="block w-full h-full">
                  <img
                    key={slide.id}
                    src={slide.image}
                    alt={slide.tabTitle}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (!el.dataset.fb) {
                        el.dataset.fb = "1";
                        el.src = slide.fallback;
                      }
                    }}
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                </Link>
                <button
                  type="button"
                  aria-label="Slide trước"
                  onClick={() =>
                    setActiveSlide(
                      (prev) => (prev - 1 + CPS_MEDIA.heroSlides.length) % CPS_MEDIA.heroSlides.length
                    )
                  }
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-14 rounded-r-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center opacity-75 hover:opacity-100 transition cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Slide tiếp"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % CPS_MEDIA.heroSlides.length)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-14 rounded-l-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center opacity-75 hover:opacity-100 transition cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* 3 Real Sub-Promo Banners Underneath Slider (flush aligned with sidebar bottom) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {CPS_MEDIA.subHeroBanners.map((b) => (
              <Link
                key={b.title}
                href={b.href}
                className="block rounded-[12px] overflow-hidden cps-shadow-50 hover:shadow-md transition bg-white"
              >
                <img
                  src={b.image}
                  alt={b.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto aspect-[690/300] object-cover"
                />
              </Link>
            ))}
          </div>
        </div>

        {/* Right Column: Smember Card (circular mascot backing + Gift link) + Compact Quick Menu + Bottom Banner */}
        <aside className="hidden lg:flex flex-col gap-2.5 h-full">
          <div className="bg-white rounded-[12px] cps-shadow-200 p-3 text-xs">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#f2f2f3] flex items-center justify-center shrink-0">
                <img
                  src={CPS_MEDIA.smemberMascot}
                  alt="Smember Mascot"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-[12.5px] text-[#18181b] leading-snug">
                  {user ? user.name.split("(")[0].trim() : "Chào mừng bạn đến với CellphoneS"}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-[#52525b] mt-1.5 leading-snug">
              {user
                ? `Hạng ${getSmemberTierLabel(user.smemberTier)} • ${user.smemberPoints.toLocaleString("vi-VN")} điểm tích lũy`
                : "Nhập hội thành viên Smember để không bỏ lỡ các ưu đãi hấp dẫn."}
            </p>
            {!user ? (
              <div className="mt-2 flex items-center gap-1.5 text-[11.5px]">
                <Link href="/dang-nhap" className="text-[#d70018] font-semibold hover:underline">
                  Đăng nhập
                </Link>
                <span className="text-zinc-400">hoặc</span>
                <button
                  type="button"
                  onClick={() => void switchDemoUser("svip")}
                  className="text-[#d70018] font-semibold hover:underline cursor-pointer"
                >
                  Thử S-VIP
                </button>
              </div>
            ) : (
              <div className="mt-2 flex items-center justify-between pt-1.5 border-t border-zinc-100 text-[11px]">
                <Link
                  href="/tra-cuu-don-hang"
                  className="text-[#d70018] font-semibold hover:underline flex items-center gap-1"
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span>Xem ưu đãi Smember</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
                <button
                  type="button"
                  onClick={() => void switchDemoUser(user.role === "ADMIN" ? "svip" : "admin")}
                  className="text-[#2570eb] font-semibold hover:underline cursor-pointer"
                >
                  {user.role === "ADMIN" ? "Khách" : "Admin"}
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-[12px] cps-shadow-200 p-2.5 flex-1 flex flex-col gap-2.5 text-xs">
            <div className="space-y-2.5">
              <div>
                <div className="text-[11.5px] font-semibold text-center text-[#18181b] bg-[#ededf0] py-1.5 rounded-[8px] mb-1.5">
                  Ưu đãi cho giáo dục
                </div>
                <ul className="space-y-1 px-1 text-[11px] text-[#2b2b30]">
                  <li>
                    <Link href="/tim-kiem?need=Sinh+viên" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <GraduationCap className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>Deal hot <strong>học sinh sinh viên</strong></span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/tim-kiem?category=laptop" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <Laptop className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>Laptop <strong>ưu đãi khủng</strong></span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/dang-nhap" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <UserPlus className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>Đăng ký <strong>nhận ưu đãi S-Student</strong></span>
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="text-[11.5px] font-semibold text-center text-[#18181b] bg-[#ededf0] py-1.5 rounded-[8px] mb-1.5">
                  Thu cũ lên đời giá hời
                </div>
                <ul className="space-y-1 px-1 text-[11px] text-[#2b2b30]">
                  <li>
                    <Link href="/thu-cu-doi-moi" className="hover:text-[#d70018] font-medium flex items-center gap-1 min-h-[26px]">
                      <Camera className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span className="truncate">Định giá máy chuyên sâu</span>
                      <span className="px-1 py-0.2 rounded-[4px] bg-[#d70018] text-white text-[9px] font-bold shrink-0">
                        Mới
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/thu-cu-doi-moi" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <RefreshCw className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>iPhone trợ giá <strong>đến 2,5 triệu</strong></span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/thu-cu-doi-moi" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <RefreshCw className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>Samsung trợ giá <strong>đến 4 triệu</strong></span>
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="text-[11.5px] font-semibold text-center text-[#18181b] bg-[#ededf0] py-1.5 rounded-[8px] mb-1.5">
                  Khách hàng doanh nghiệp (B2B)
                </div>
                <ul className="space-y-1 px-1 text-[11px] text-[#2b2b30]">
                  <li>
                    <Link href="/admin" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <BarChart3 className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>Đăng ký <strong>S-Business & Admin AI</strong></span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/dang-nhap?mode=register" className="hover:text-[#d70018] flex items-center gap-1.5 min-h-[26px]">
                      <Scale className="w-3.5 h-3.5 text-[#d70018] shrink-0" />
                      <span>Xuất VAT & <strong>chiết khấu doanh nghiệp</strong></span>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <Link href="/tim-kiem?flashSale=true" className="mt-auto block rounded-[8px] overflow-hidden">
              <img
                src={CPS_MEDIA.rightBottomBanner}
                alt="Hàng mới đổ bộ giảm đến 50%"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-cover"
              />
            </Link>
          </div>
        </aside>
      </section>

      {/* ================= 2. FULL-WIDTH ANIMATED GIF MID PROMO BANNER ================= */}
      <section>
        <Link href="/#flash-sale" className="block rounded-[12px] overflow-hidden cps-shadow-50">
          <img
            src={CPS_MEDIA.midPromoGifDesktop}
            alt="Xả kho hết cỡ - Giảm toàn bộ đến 90%"
            referrerPolicy="no-referrer"
            className="w-full h-auto object-cover"
          />
        </Link>
      </section>

      {/* ================= 3. QUICK CATEGORY CUTOUT PHOTO STRIP (ẢNH #1 USER GỬI!) ================= */}
      <section className="!mt-3 relative bg-white py-1">
        {/* Desktop Left/Right Scroll Arrows + Subtle Right Fade Mask */}
        <button
          type="button"
          aria-label="Danh mục trước"
          onClick={() => stepQuickStrip(-1)}
          className="hidden md:flex absolute left-0 top-[36%] -translate-y-1/2 z-20 w-7 h-10 rounded-r-[8px] bg-white/95 hover:bg-zinc-100 border border-zinc-200/80 shadow-sm items-center justify-center text-zinc-700 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Danh mục tiếp"
          onClick={() => stepQuickStrip(1)}
          className="hidden md:flex absolute right-0 top-[36%] -translate-y-1/2 z-20 w-7 h-10 rounded-l-[8px] bg-white/95 hover:bg-zinc-100 border border-zinc-200/80 shadow-sm items-center justify-center text-zinc-700 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <div className="hidden md:block pointer-events-none absolute top-0 bottom-6 right-7 w-3 bg-gradient-to-l from-white to-transparent z-10" />

        <div
          ref={quickStripRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = Math.max(1, el.scrollWidth - el.clientWidth);
            const totalDots = window.innerWidth >= 768 ? 2 : 4;
            setQuickPage(Math.min(totalDots - 1, Math.round((el.scrollLeft / max) * (totalDots - 1))));
          }}
          className="flex items-start gap-2.5 md:gap-3 overflow-x-auto no-scrollbar scroll-smooth py-1 px-1 md:px-0 md:mx-8"
        >
          {CPS_MEDIA.quickCategories.map((qc) => (
            <Link
              key={qc.label}
              href={qc.href}
              className="w-[84px] md:w-[92px] shrink-0 flex flex-col items-center justify-start group text-center"
            >
              <div className="w-[60px] h-[60px] p-1 flex items-center justify-center">
                <img
                  src={qc.icon}
                  alt={qc.label}
                  referrerPolicy="no-referrer"
                  className="w-[56px] h-[56px] object-contain group-hover:scale-108 transition-transform"
                  loading="lazy"
                />
              </div>
              <span className="mt-1 text-[12px] font-medium text-[#18181b] group-hover:text-[#d70018] leading-tight line-clamp-2 min-h-[30px] px-0.5">
                {qc.label}
              </span>
            </Link>
          ))}
        </div>

        {/* Exact Pagination Dash Indicators (2 accurate desktop pages / 4 mobile pages) */}
        <div className="hidden md:flex items-center justify-center gap-1.5 mt-1">
          {[0, 1].map((dot) => (
            <button
              key={dot}
              type="button"
              aria-label={`Trang danh mục ${dot + 1}`}
              onClick={() => scrollQuickStripTo(dot, 2)}
              className={`h-[3px] rounded-full transition-all cursor-pointer ${
                Math.min(1, quickPage) === dot ? "w-5 bg-[#d70018]" : "w-2 bg-[#cfcfd3] hover:bg-zinc-400"
              }`}
            />
          ))}
        </div>
        <div className="flex md:hidden items-center justify-center gap-1.5 mt-1">
          {[0, 1, 2, 3].map((dot) => (
            <button
              key={dot}
              type="button"
              aria-label={`Trang danh mục ${dot + 1}`}
              onClick={() => scrollQuickStripTo(dot, 4)}
              className={`h-[3px] rounded-full transition-all cursor-pointer ${
                quickPage === dot ? "w-5 bg-[#d70018]" : "w-2 bg-[#cfcfd3] hover:bg-zinc-400"
              }`}
            />
          ))}
        </div>
      </section>

      {/* ================= 4. EXACT FLASHSALE XẢ KHO & HOT SALE CUỐI TUẦN (ẢNH #2 & #3 USER GỬI!) ================= */}
      <section id="flash-sale" className="pt-5 relative">
        {/* Exact Coral Trapezoid Header Shelf (2026_header_bg.png) + Dual Italic 3D Tabs */}
        <div
          className="relative z-10 w-[calc(100%-24px)] md:w-[calc(100%-56px)] mx-auto h-[48px] md:h-[60px] pb-[10px] md:pb-[12px] flex items-end justify-between px-4 md:px-9 gap-2.5 md:gap-3"
          style={{
            backgroundImage: `url("${CPS_MEDIA.flashSaleHeaderBg}")`,
            backgroundSize: "100% 100%",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        >
          {/* Tab 1: FLASHSALE XẢ KHO */}
          <button
            type="button"
            onClick={() => {
              setFlashTab("flash");
              setFlashOffset(0);
            }}
            className="w-[calc(50%-6px)] flex flex-col items-center cursor-pointer group"
          >
            <div
              className={`w-[92%] h-[42px] md:h-[52px] rounded-t-[16px] flex items-center justify-center font-bold uppercase italic text-[13px] sm:text-base md:text-[19px] tracking-wide transition ${
                flashTab === "flash" ? "text-white" : "text-[#d65b67] group-hover:text-white"
              }`}
              style={{
                backgroundImage:
                  flashTab === "flash"
                    ? "linear-gradient(rgb(207, 31, 43), rgb(217, 65, 72))"
                    : "linear-gradient(rgb(207, 31, 43), rgb(143, 15, 26))",
                boxShadow:
                  flashTab === "flash" ? "inset 0px -5px 5px rgb(143, 15, 26)" : "none",
              }}
            >
              FLASHSALE XẢ KHO
            </div>
            <div
              className="w-full h-[9px] md:h-[10px] rounded-t-[10px]"
              style={{
                backgroundColor: flashTab === "flash" ? "rgb(143, 15, 26)" : "rgb(162, 17, 29)",
              }}
            />
          </button>

          {/* Tab 2: HOT SALE CUỐI TUẦN */}
          <button
            type="button"
            onClick={() => {
              setFlashTab("weekend");
              setFlashOffset(0);
            }}
            className="w-[calc(50%-6px)] flex flex-col items-center cursor-pointer group"
          >
            <div
              className={`w-[92%] h-[42px] md:h-[52px] rounded-t-[16px] flex items-center justify-center font-bold uppercase italic text-[13px] sm:text-base md:text-[19px] tracking-wide transition ${
                flashTab === "weekend" ? "text-white" : "text-[#d65b67] group-hover:text-white"
              }`}
              style={{
                backgroundImage:
                  flashTab === "weekend"
                    ? "linear-gradient(rgb(207, 31, 43), rgb(217, 65, 72))"
                    : "linear-gradient(rgb(207, 31, 43), rgb(143, 15, 26))",
                boxShadow:
                  flashTab === "weekend" ? "inset 0px -5px 5px rgb(143, 15, 26)" : "none",
              }}
            >
              HOT SALE CUỐI TUẦN
            </div>
            <div
              className="w-full h-[9px] md:h-[10px] rounded-t-[10px]"
              style={{
                backgroundColor: flashTab === "weekend" ? "rgb(143, 15, 26)" : "rgb(162, 17, 29)",
              }}
            />
          </button>
        </div>

        {/* Exact Gold-Ringed Red Flash Sale Body Box */}
        <div
          className={`relative z-20 -mt-[4px] rounded-[20px] md:rounded-[24px] cps-flashsale-body px-3.5 sm:px-6 pt-4 md:pt-5 ${
            flashTab === "flash" ? "pb-3.5 md:pb-4" : "pb-6 md:pb-8"
          }`}
        >
          {/* Floating Left & Right % Discount Badges (cleanly clear of Card 5) */}
          <img
            src={CPS_MEDIA.flashSaleLeftIcon}
            alt=""
            referrerPolicy="no-referrer"
            className="hidden md:block absolute top-[50px] -left-[22px] w-[66px] h-[66px] object-contain pointer-events-none z-30"
          />
          <img
            src={CPS_MEDIA.flashSaleRightIcon}
            alt=""
            referrerPolicy="no-referrer"
            className="hidden md:block absolute top-[6px] right-[4px] w-[62px] h-[62px] object-contain pointer-events-none z-30"
          />

          {/* Top Controls Row: Slot/Category Selector on Left + Flip Countdown on Right */}
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 px-1 md:pl-6 md:pr-2">
            {flashTab === "flash" ? (
              <div className="flex items-center justify-center md:justify-start gap-2.5">
                {(["18/12", "19/12", "20/12"] as const).map((slot) => {
                  const isActive = flashSlot === slot;
                  const isPast = slot === "18/12";
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setFlashSlot(slot);
                        setFlashOffset(slot === "18/12" ? 0 : slot === "19/12" ? 1 : 2);
                      }}
                      className={`px-3 md:px-4 h-8 md:h-[36px] text-xs md:text-[14px] font-semibold transition cursor-pointer border-b-2 md:border-[2px] md:rounded-full flex items-center justify-center ${
                        isActive
                          ? "bg-white/10 text-white border-[#ffd530] md:border-white md:bg-white md:text-[#d70018]"
                          : isPast
                          ? "border-white/40 md:border-white/60 text-white/70 opacity-75 hover:opacity-100"
                          : "border-white/70 md:border-white text-white hover:bg-white/15"
                      }`}
                    >
                      9-11h {slot}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center md:justify-start gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setHotSaleCat("phone-tablet");
                    setFlashOffset(0);
                  }}
                  className={`px-3.5 md:px-4 h-8 md:h-[36px] text-xs md:text-[14px] font-semibold transition cursor-pointer border-b-2 md:border-[2px] md:rounded-full flex items-center justify-center ${
                    hotSaleCat === "phone-tablet"
                      ? "bg-white/10 text-white border-[#ffd530] md:border-white md:bg-white md:text-[#d70018]"
                      : "border-white/60 md:border-white text-white hover:bg-white/15"
                  }`}
                >
                  Điện thoại, Tablet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHotSaleCat("acc-health");
                    setFlashOffset(0);
                  }}
                  className={`px-3.5 md:px-4 h-8 md:h-[36px] text-xs md:text-[14px] font-semibold transition cursor-pointer border-b-2 md:border-[2px] md:rounded-full flex items-center justify-center ${
                    hotSaleCat === "acc-health"
                      ? "bg-white/10 text-white border-[#ffd530] md:border-white md:bg-white md:text-[#d70018]"
                      : "border-white/60 md:border-white text-white hover:bg-white/15"
                  }`}
                >
                  Phụ kiện, Sức Khỏe
                </button>
              </div>
            )}

            {/* Exact CellphoneS 35x36 White Flip Countdown Boxes */}
            <div className="flex items-center justify-center md:justify-end gap-1.5 md:gap-2 md:pr-10">
              <span className="text-white uppercase text-xs md:text-[15.5px] font-semibold tracking-wide">
                {flashTab === "flash" ? "BẮT ĐẦU SAU" : "KẾT THÚC SAU"}
              </span>
              <div className="flex items-center gap-1">
                {[
                  flashTab === "flash" ? pad2(countdown.d) : "01",
                  flashTab === "flash" ? pad2(countdown.h) : "22",
                  pad2(countdown.m),
                  pad2(countdown.s),
                ].map((digit, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <span className="text-white text-lg md:text-2xl font-bold">:</span>}
                    <span className="w-7 h-7 md:w-[35px] md:h-[36px] rounded-[6px] bg-white text-black font-bold text-sm md:text-[19px] flex items-center justify-center shadow-xs">
                      {digit}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* 5-Column Carousel with Flush-Inside Left/Right Arrows */}
          <div className="relative">
            <button
              type="button"
              aria-label="Trước"
              onClick={() => setFlashOffset((prev) => (prev - 1 + flashPool.length) % Math.max(1, flashPool.length))}
              className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-30 w-[30px] h-[60px] rounded-r-full bg-white/90 hover:bg-white shadow-md items-center justify-center text-zinc-800 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Tiếp"
              onClick={() => setFlashOffset((prev) => (prev + 1) % Math.max(1, flashPool.length))}
              className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-30 w-[30px] h-[60px] rounded-l-full bg-white/90 hover:bg-white shadow-md items-center justify-center text-zinc-800 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {visibleFlashProducts.map((p) => (
                <ProductCard
                  key={`${flashTab}-${flashSlot}-${p.id}`}
                  product={p}
                  variant={flashTab === "flash" ? "flash" : "hotsale"}
                  isUpcoming={flashTab === "flash" && flashSlot !== "18/12"}
                />
              ))}
            </div>
          </div>

          {flashTab === "flash" && (
            <p className="mt-3.5 text-center text-[11.5px] md:text-xs font-medium text-white/95">
              Chỉ áp dụng thanh toán online thành công — Mỗi SĐT chỉ được mua 1 sản phẩm cùng loại - Không áp dụng cùng ưu đãi S-Student
            </p>
          )}
        </div>
      </section>

      {/* ================= 5. EXACT "✦ GỢI Ý CHO BẠN" CURVED BLUE HEADER BOX (ẢNH #4 TRÊN!) ================= */}
      <section className="rounded-[24px] p-[3px] bg-gradient-to-br from-[#629bf8] via-[#93c5fd] to-[#f7c9a3] shadow-xs">
        <div className="relative rounded-[21px] cps-suggest-surface px-3 pt-12 pb-4">
          {/* Exact Top-Centered Curved Blue Pill Header (-top-[3px] flush, Dual 4-Point Sparkle Stars) */}
          <div className="absolute -top-[3px] left-1/2 -translate-x-1/2 w-[90%] md:w-[60%] lg:w-[40%] py-1.5 rounded-b-full bg-gradient-to-t from-[#629bf8] to-[#7cabf9]/90 flex items-center justify-center gap-2 text-white font-bold uppercase text-base md:text-[20px] shadow-xs">
            <svg width="26" height="24" viewBox="0 0 28 24" fill="none" aria-hidden="true">
              <path
                d="M11 2L13.3 9.2L20.5 11.5L13.3 13.8L11 21L8.7 13.8L1.5 11.5L8.7 9.2L11 2Z"
                fill="url(#cpsSparkleMain)"
              />
              <path
                d="M22.5 3L23.5 6.2L26.7 7.2L23.5 8.2L22.5 11.4L21.5 8.2L18.3 7.2L21.5 6.2L22.5 3Z"
                fill="url(#cpsSparkleSmall)"
              />
              <defs>
                <linearGradient id="cpsSparkleMain" x1="1.5" y1="2" x2="20.5" y2="21" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFFFFF" />
                  <stop offset="1" stopColor="#89D8FF" />
                </linearGradient>
                <linearGradient id="cpsSparkleSmall" x1="18.3" y1="3" x2="26.7" y2="11.4" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFFFFF" />
                  <stop offset="1" stopColor="#89D8FF" />
                </linearGradient>
              </defs>
            </svg>
            <span>GỢI Ý CHO BẠN</span>
          </div>

          {/* Left/Right Half-Pill Carousel Arrows (aligned cleanly at 42% card-image center) */}
          <button
            type="button"
            aria-label="Gợi ý trước"
            onClick={() => setSuggestOffset((prev) => (prev - 1 + suggestedPool.length) % suggestedPool.length)}
            className="hidden md:flex absolute left-3 top-[42%] -translate-y-1/2 z-20 w-8 h-16 rounded-r-full bg-white/90 hover:bg-white shadow-md items-center justify-center text-zinc-800 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Gợi ý tiếp"
            onClick={() => setSuggestOffset((prev) => (prev + 1) % suggestedPool.length)}
            className="hidden md:flex absolute right-3 top-[42%] -translate-y-1/2 z-20 w-8 h-16 rounded-l-full bg-white/90 hover:bg-white shadow-md items-center justify-center text-zinc-800 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {visibleSuggested.map((p) => (
              <ProductCard key={`sug-${p.id}`} product={p} variant="suggested" />
            ))}
          </div>
        </div>
      </section>

      {/* ================= 6. EXACT "DEAL SỐC MỖI NGÀY | SẢN PHẨM HOT TREND | HÀNG MỚI VỀ" (ẢNH #4 DƯỚI!) ================= */}
      <section className="relative">
        {/* Exact 3 Equal Detached-Top Tabs (V-Notch Separation + Seamless Active Border Join) */}
        <div className="relative z-10 grid grid-cols-3 -mb-[3px]">
          <button
            type="button"
            onClick={() => {
              setDealTab("deal");
              setDealOffset(0);
            }}
            className={`h-[56px] md:h-[68px] px-2 flex items-center justify-center rounded-t-[16px] cursor-pointer transition ${
              dealTab === "deal"
                ? "relative z-20 border-[3px] border-b-0 border-[#609AFA] bg-[#EFF5FF]"
                : "border border-b-[3px] border-zinc-200/80 border-b-[#609AFA] bg-[#F7F7F8] hover:bg-zinc-100"
            }`}
          >
            <img
              src={CPS_MEDIA.dealSocTabGraphic}
              alt="DEAL SỐC MỖI NGÀY"
              referrerPolicy="no-referrer"
              className="max-h-9 md:max-h-[48px] w-auto object-contain"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              setDealTab("hot");
              setDealOffset(0);
            }}
            className={`h-[56px] md:h-[68px] px-2 flex items-center justify-center text-center font-bold uppercase text-xs sm:text-base md:text-[20px] lg:text-[22px] xl:text-[24px] text-[#1E97EE] rounded-t-[16px] cursor-pointer transition ${
              dealTab === "hot"
                ? "relative z-20 border-[3px] border-b-0 border-[#609AFA] bg-[#EFF5FF]"
                : "border border-b-[3px] border-zinc-200/80 border-b-[#609AFA] bg-[#F7F7F8] hover:bg-zinc-100"
            }`}
          >
            SẢN PHẨM HOT TREND
          </button>

          <button
            type="button"
            onClick={() => {
              setDealTab("new");
              setDealOffset(0);
            }}
            className={`h-[56px] md:h-[68px] px-2 flex items-center justify-center text-center font-bold uppercase text-xs sm:text-base md:text-[20px] lg:text-[22px] xl:text-[24px] text-[#1E97EE] rounded-t-[16px] cursor-pointer transition ${
              dealTab === "new"
                ? "relative z-20 border-[3px] border-b-0 border-[#609AFA] bg-[#EFF5FF]"
                : "border border-b-[3px] border-zinc-200/80 border-b-[#609AFA] bg-[#F7F7F8] hover:bg-zinc-100"
            }`}
          >
            HÀNG MỚI VỀ
          </button>
        </div>

        {/* Seamless Bordered Body Surface */}
        <div
          className={`relative z-0 border-[3px] border-[#609AFA] cps-dealsoc-surface rounded-b-[16px] p-3.5 space-y-3 ${
            dealTab === "deal"
              ? "rounded-tr-[16px]"
              : dealTab === "new"
              ? "rounded-tl-[16px]"
              : "rounded-t-[16px]"
          }`}
        >
          {/* Row 1: Exact Rounded-Full Category Pills */}
          <div className="flex items-center justify-start md:justify-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {CPS_MEDIA.dealSocCategoryPills.map((pill) => {
              const active = dealCat === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setDealCat(pill.key);
                    setDealSub("all");
                    setDealOffset(0);
                  }}
                  className={`px-3.5 py-1.5 rounded-full border text-xs md:text-[13.5px] shrink-0 transition cursor-pointer ${
                    active
                      ? "border-[#2570eb] bg-[#EFF5FF] text-[#2570eb] font-semibold"
                      : "border-[#dcdce0] bg-white text-[#2b2b30] font-medium hover:border-[#2570eb] hover:text-[#2570eb]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Row 2: Exact Square-Rounded (rounded-[6px], h-10) Subcategory Strip with Scroll Chevrons */}
          {dealCat === "phu-kien" && (
            <div className="relative">
              <button
                type="button"
                aria-label="Nhóm phụ kiện trước"
                onClick={() => stepDealSubStrip(-1)}
                className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-20 w-7 h-9 rounded-r-[6px] bg-white/95 hover:bg-zinc-100 border border-zinc-200 shadow-xs items-center justify-center text-zinc-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Nhóm phụ kiện tiếp"
                onClick={() => stepDealSubStrip(1)}
                className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-20 w-7 h-9 rounded-l-[6px] bg-white/95 hover:bg-zinc-100 border border-zinc-200 shadow-xs items-center justify-center text-zinc-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="hidden md:block pointer-events-none absolute top-0 bottom-0 right-7 w-10 bg-gradient-to-l from-[#eff5ff] to-transparent z-10" />

              <div
                ref={dealSubRef}
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 md:px-9"
              >
                {CPS_MEDIA.dealSocSubCategories.map((sub) => {
                  const active = dealSub === sub.key;
                  return (
                    <button
                      key={sub.key}
                      type="button"
                      onClick={() => {
                        setDealSub(sub.key);
                        setDealOffset(0);
                      }}
                      className={`h-10 px-3.5 rounded-[6px] border text-xs md:text-[13.5px] font-semibold shrink-0 flex items-center gap-2 transition cursor-pointer ${
                        active
                          ? "border-[#2570eb] bg-[#EFF5FF] text-[#2570eb]"
                          : "border-[#dcdce0] bg-white text-[#2b2b30] hover:border-[#2570eb] hover:text-[#2570eb]"
                      }`}
                    >
                      {sub.icon && (
                        <img
                          src={sub.icon}
                          alt={sub.label}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 object-contain shrink-0"
                          loading="lazy"
                        />
                      )}
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5-Column Deal Products Carousel (Arrows raised to image-center top-[110px], flush left-0/right-0) */}
          <div className="relative">
            {dealPool.length > 5 && (
              <>
                <button
                  type="button"
                  aria-label="Deal trước"
                  onClick={() => setDealOffset((prev) => (prev - 1 + dealPool.length) % dealPool.length)}
                  className="hidden md:flex absolute left-0 top-[110px] -translate-y-1/2 z-20 w-[30px] h-[60px] rounded-r-full bg-white/90 hover:bg-white shadow-md items-center justify-center text-zinc-800 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Deal tiếp"
                  onClick={() => setDealOffset((prev) => (prev + 1) % dealPool.length)}
                  className="hidden md:flex absolute right-0 top-[110px] -translate-y-1/2 z-20 w-[30px] h-[60px] rounded-l-full bg-white/90 hover:bg-white shadow-md items-center justify-center text-zinc-800 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {visibleDealProducts.map((p) => (
                <ProductCard key={`deal-${p.id}`} product={p} variant="dealsoc" />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= 7. TRUNG TÂM 10 TÍNH NĂNG AI (TRỌNG TÂM ĐỒ ÁN) ================= */}
      <section className="rounded-[16px] bg-gradient-to-r from-[#071011] via-[#2b0910] to-[#990011] text-white px-4 py-3 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-[8px] bg-[#d70018] flex items-center justify-center shrink-0 shadow">
              <Sparkles className="w-4 h-4 text-[#FFFDBC]" />
            </div>
            <div>
              <h2 className="text-[13.5px] font-extrabold text-[#FFFDBC] leading-tight">
                Hệ sinh thái 10 Tính năng AI CellphoneS (Gemini Live)
              </h2>
              <p className="text-[10.5px] text-zinc-200">
                Chat/Voice Tool Calling • Vision Trade-in • Visual Search • Smart Compare • Admin BI
              </p>
            </div>
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => openAiWithPrompt("Tầm 15 triệu tư vấn điện thoại pin trâu chụp ảnh đẹp")}
              className="px-2.5 py-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-[11.5px] font-bold flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <Bot className="w-3.5 h-3.5 text-[#FFFDBC]" /> S-Ant AI
            </button>
            <button
              type="button"
              onClick={() => setVisualSearchOpen(true)}
              className="px-2.5 py-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-[11.5px] font-bold flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-[#FFFDBC]" /> Tìm bằng Ảnh
            </button>
            <Link
              href="/thu-cu-doi-moi"
              className="px-2.5 py-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-[11.5px] font-bold flex items-center gap-1 transition shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#FFFDBC]" /> Thu cũ AI
            </Link>
            <Link
              href="/so-sanh?items=iphone-18-pro,samsung-galaxy-s26-ultra"
              className="px-2.5 py-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-[11.5px] font-bold flex items-center gap-1 transition shrink-0"
            >
              <Scale className="w-3.5 h-3.5 text-[#FFFDBC]" /> So sánh AI
            </Link>
            <Link
              href="/admin"
              className="px-2.5 py-1.5 rounded-[8px] bg-[#FFFDBC] text-[#990011] hover:bg-amber-100 text-[11.5px] font-extrabold flex items-center gap-1 transition shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" /> Admin AI BI
            </Link>
          </div>
        </div>
      </section>

      {/* ================= 8. ĐIỆN THOẠI | MÁY TÍNH BẢNG SHELF ================= */}
      <section className="space-y-3 pt-1">
        <div className="grid grid-cols-2 border-b border-zinc-200">
          <button
            type="button"
            onClick={() => {
              setMobileTab("dien-thoai");
              setSelectedBrand("all");
              setSelectedNeed("all");
              setActivePersona(null);
            }}
            className={`py-3 text-sm sm:text-base font-black uppercase tracking-wide border-b-2 transition cursor-pointer ${
              mobileTab === "dien-thoai"
                ? "border-[#d70018] text-[#d70018] bg-gradient-to-t from-[#fbe6e8]/70 to-transparent"
                : "border-transparent text-zinc-700 hover:text-[#d70018]"
            }`}
          >
            Điện thoại
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab("may-tinh-bang");
              setSelectedBrand("all");
              setSelectedNeed("all");
              setActivePersona(null);
            }}
            className={`py-3 text-sm sm:text-base font-black uppercase tracking-wide border-b-2 transition cursor-pointer ${
              mobileTab === "may-tinh-bang"
                ? "border-[#d70018] text-[#d70018] bg-gradient-to-t from-[#fbe6e8]/70 to-transparent"
                : "border-transparent text-zinc-700 hover:text-[#d70018]"
            }`}
          >
            Máy tính bảng
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)] gap-3 items-start">
          <div className="hidden lg:flex flex-col gap-3">
            {CPS_MEDIA.phoneVerticalBanners.map((b) => (
              <Link
                key={b.title}
                href={b.href}
                className="block rounded-[16px] overflow-hidden cps-shadow-50 hover:shadow-lg transition"
              >
                <img
                  src={b.image}
                  alt={b.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-cover"
                  loading="lazy"
                />
              </Link>
            ))}
          </div>

          <div className="space-y-3 min-w-0">
            {mobileTab === "dien-thoai" && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CPS_MEDIA.phoneNeedCards.map((n) => {
                  const active = selectedNeed === n.tag;
                  return (
                    <button
                      key={n.tag}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setSelectedNeed("all");
                          setActivePersona(null);
                        } else {
                          setSelectedNeed(n.tag);
                          setActivePersona(n.persona);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-[8px] border text-xs font-bold shrink-0 flex items-center gap-2 transition cursor-pointer ${
                        active
                          ? "bg-[#fbe6e8] border-[#d70018] text-[#d70018]"
                          : "bg-[#f2f2f3] border-transparent text-[#18181b] hover:border-zinc-300"
                      }`}
                    >
                      <img
                        src={n.icon}
                        alt={n.label}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 object-contain rounded-[4px]"
                      />
                      <span>{n.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(mobileTab === "may-tinh-bang"
                  ? [
                      { slug: "all", name: "Tất cả" },
                      { slug: "apple", name: "Apple iPad" },
                      { slug: "lenovo", name: "Lenovo" },
                    ]
                  : [
                      { slug: "all", name: "Tất cả" },
                      { slug: "apple", name: "Apple" },
                      { slug: "samsung", name: "Samsung" },
                      { slug: "xiaomi", name: "Xiaomi" },
                      { slug: "oppo", name: "OPPO" },
                    ]
                ).map((b) => (
                  <button
                    key={b.slug}
                    type="button"
                    onClick={() => setSelectedBrand(b.slug)}
                    className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                      selectedBrand === b.slug
                        ? "bg-[#d70018] text-white border-[#d70018]"
                        : "bg-white text-[#2b2b30] border-[#e4e4e7] hover:border-[#d70018] hover:text-[#d70018]"
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
              <Link
                href={`/tim-kiem?category=${mobileTab}`}
                className="text-xs font-bold text-[#2570eb] hover:underline flex items-center gap-0.5"
              >
                Xem tất cả <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {mobileShelfProducts.length === 0 ? (
              <div className="rounded-[12px] border border-zinc-200 bg-[#f7f7f8] p-8 text-center space-y-2 text-xs text-zinc-600">
                <p className="font-semibold">
                  Chưa có sản phẩm khớp đồng thời hãng và nhu cầu đã chọn.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrand("all");
                    setSelectedNeed("all");
                    setActivePersona(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#d70018] text-white font-bold cursor-pointer"
                >
                  Xem tất cả {mobileTab === "may-tinh-bang" ? "Máy tính bảng" : "Điện thoại"}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {mobileShelfProducts.map((product) => {
                  const fit = activePersona
                    ? computeFitScores(product).find((f) => f.persona === activePersona)
                    : undefined;
                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      fitBadge={fit ? { label: "AI Fit", score: fit.score } : undefined}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================= 9. LAPTOP SHELF ================= */}
      <section className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
          <h2 className="text-lg sm:text-xl font-black uppercase text-[#18181b]">LAPTOP</h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { slug: "all", name: "Tất cả" },
              { slug: "apple", name: "MacBook" },
              { slug: "lenovo", name: "Lenovo" },
              { slug: "asus", name: "ASUS" },
              { slug: "dell", name: "Dell" },
            ].map((b) => (
              <button
                key={b.slug}
                type="button"
                onClick={() => setLaptopBrand(b.slug)}
                className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                  laptopBrand === b.slug
                    ? "bg-[#d70018] text-white border-[#d70018]"
                    : "bg-white text-[#2b2b30] border-[#e4e4e7] hover:border-[#d70018]"
                }`}
              >
                {b.name}
              </button>
            ))}
            <Link href="/tim-kiem?category=laptop" className="text-xs font-bold text-[#2570eb] hover:underline ml-2">
              Xem tất cả ›
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)] gap-3 items-start">
          <Link
            href={CPS_MEDIA.laptopVerticalBanners[0].href}
            className="hidden lg:block rounded-[16px] overflow-hidden cps-shadow-50 hover:shadow-lg transition"
          >
            <img
              src={CPS_MEDIA.laptopVerticalBanners[0].image}
              alt={CPS_MEDIA.laptopVerticalBanners[0].title}
              referrerPolicy="no-referrer"
              className="w-full h-auto object-cover"
              loading="lazy"
            />
          </Link>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {laptopProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* ================= 10. ĐỒNG HỒ | ÂM THANH | PHỤ KIỆN SHELF ================= */}
      <section className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                { slug: "dong-ho", label: "ĐỒNG HỒ" },
                { slug: "am-thanh", label: "ÂM THANH" },
                { slug: "phu-kien", label: "PHỤ KIỆN" },
              ] as const
            ).map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => setExtraTab(t.slug)}
                className={`px-4 py-1.5 rounded-[8px] text-xs sm:text-sm font-black uppercase transition cursor-pointer ${
                  extraTab === t.slug
                    ? "bg-[#d70018] text-white shadow-sm"
                    : "bg-[#f2f2f3] text-[#2b2b30] hover:bg-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Link href={`/tim-kiem?category=${extraTab}`} className="text-xs font-bold text-[#2570eb] hover:underline">
            Xem tất cả ›
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {extraProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* ================= 11. VIDEO QUẢNG CÁO & REVIEW SẢN PHẨM ================= */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-black uppercase text-[#18181b] flex items-center gap-2">
            <Play className="w-5 h-5 fill-[#d70018] text-[#d70018]" />
            <span>VIDEO QUẢNG CÁO & REVIEW SẢN PHẨM</span>
          </h2>
          <Link href="/san-pham/iphone-18-pro" className="text-xs font-bold text-[#2570eb] hover:underline">
            Xem trên trang sản phẩm ›
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CPS_MEDIA.promoVideos.map((v) => (
            <div
              key={v.id}
              onClick={() => setPlayingVideo(v)}
              className="group bg-white rounded-[16px] overflow-hidden border border-zinc-200 cps-shadow-50 hover:shadow-lg transition cursor-pointer flex flex-col"
            >
              <div className="relative aspect-video bg-zinc-950 overflow-hidden">
                <img
                  src={v.thumbnail}
                  alt={v.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-[#d70018] text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </span>
                </div>
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[4px] bg-[#d70018] text-white text-[10px] font-black">
                  {v.badge}
                </span>
                <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[4px] bg-black/75 text-white text-[10px] font-bold">
                  {v.duration}
                </span>
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                <h3 className="text-xs font-bold text-[#18181b] line-clamp-2 group-hover:text-[#d70018]">
                  {v.title}
                </h3>
                <span className="text-[11px] font-semibold text-[#2570eb]">▶ Phát video ngay</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ================= 12. CHUYÊN TRANG THƯƠNG HIỆU ================= */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {CPS_MEDIA.brandCampaignBanners.map((b) => (
          <Link
            key={b.title}
            href={b.href}
            className="block rounded-[16px] overflow-hidden cps-shadow-50 border border-zinc-100 hover:shadow-md transition"
          >
            <img
              src={b.image}
              alt={b.title}
              referrerPolicy="no-referrer"
              className="w-full h-auto object-cover"
              loading="lazy"
            />
          </Link>
        ))}
      </section>

      {/* ================= 13. TIN CÔNG NGHỆ (4 BÀI SFORUM THẬT) ================= */}
      <section id="tin-cong-nghe" className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-black uppercase text-[#18181b]">TIN CÔNG NGHỆ</h2>
          <Link href="/tim-kiem" className="text-xs font-bold text-[#2570eb] hover:underline">
            Xem tất cả ›
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CPS_MEDIA.techNews.map((n) => (
            <Link
              key={n.title}
              href={n.href}
              className="group bg-white rounded-[16px] overflow-hidden border border-zinc-200 cps-shadow-50 hover:shadow-md transition flex flex-col"
            >
              <div className="aspect-[16/9] overflow-hidden bg-zinc-100">
                <img
                  src={n.image}
                  alt={n.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
              </div>
              <div className="p-3">
                <h3 className="text-xs font-bold text-[#18181b] line-clamp-2 group-hover:text-[#d70018]">
                  {n.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ================= PLAYABLE YOUTUBE VIDEO MODAL ================= */}
      {playingVideo && (
        <div
          className="fixed inset-0 z-[1350] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPlayingVideo(null)}
        >
          <div
            className="bg-zinc-950 rounded-[16px] w-full max-w-3xl overflow-hidden shadow-2xl border border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 flex items-center justify-between text-white border-b border-zinc-800">
              <h3 className="text-xs sm:text-sm font-extrabold truncate pr-4">{playingVideo.title}</h3>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${playingVideo.youtubeId}?autoplay=1`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
            <div className="px-4 py-3 bg-zinc-900 flex items-center justify-between text-xs">
              <span className="text-zinc-300">Video giới thiệu chính thức CellphoneS</span>
              <Link
                href={`/san-pham/${playingVideo.productSlug}`}
                onClick={() => setPlayingVideo(null)}
                className="px-3.5 py-1.5 rounded-[8px] bg-[#d70018] hover:bg-[#990011] text-white font-bold"
              >
                Xem sản phẩm ngay →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
