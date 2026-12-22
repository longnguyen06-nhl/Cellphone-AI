"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpCircle,
  Bot,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crosshair,
  FileText,
  Flame,
  Gift,
  Heart,
  Info,
  ListChecks,
  Loader2,
  MapPin,
  Phone,
  Play,
  PlaySquare,
  Plus,
  PlusCircle,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  ThumbsDown,
  ThumbsUp,
  Truck,
  X,
} from "lucide-react";
import type {
  BranchRecord,
  FitScoreBreakdown,
  ProductRecord,
  ReviewRecord,
  VoucherRecord,
} from "@/types";
import {
  calcMonthlyInstallment,
  calcSmemberDiscount,
  formatVnd,
  getEffectiveVariantPrice,
} from "@/lib/format";
import { buildCarePackagesForProduct } from "@/lib/care-packages";
import { useApp } from "@/components/AppProvider";
import { ProductCard } from "@/components/ProductCard";
import { ProductAiFitCard } from "@/components/product/ProductAiFitCard";
import { ProductReviewsSection } from "@/components/product/ProductReviewsSection";
import { ProductSpecsModal } from "@/components/product/ProductSpecsModal";
import { ProductInstallmentModal } from "@/components/product/ProductInstallmentModal";

interface BundleItem {
  product: ProductRecord;
  reason: string;
  bundleDiscount: number;
  bundlePrice?: number;
}

interface Props {
  product: ProductRecord;
  initialReviews: ReviewRecord[];
  branches: BranchRecord[];
  fitScores: FitScoreBreakdown[];
  bundles: BundleItem[];
  related: ProductRecord[];
}

interface PaymentOfferItem {
  id: string;
  badgeText: string;
  badgeBg: string;
  badgeColor: string;
  title: string;
  statusLabel: string;
  statusTone: "gray" | "green";
  detail: string;
}

const FALLBACK_PRODUCT_IMG = "/images/prod-iphone-silver.jpg";

const PAYMENT_OFFERS: PaymentOfferItem[] = [
  {
    id: "homecredit",
    badgeText: "HOME\nCREDIT",
    badgeBg: "#d70018",
    badgeColor: "#ffffff",
    title: "Giảm 400K khi trả góp qua thẻ tín dụng HOMECREDIT",
    statusLabel: "Kết thúc sau 50 ngày",
    statusTone: "gray",
    detail: "Áp dụng cho đơn hàng từ 8 triệu đồng thanh toán trả góp kỳ hạn 6-12 tháng qua thẻ tín dụng HomeCredit.",
  },
  {
    id: "vnpay",
    badgeText: "VNPAY",
    badgeBg: "#ebf3fe",
    badgeColor: "#1d4ed8",
    title: "Giảm đến 350.000 đồng cho đơn từ 5 triệu đồng",
    statusLabel: "Kết thúc sau 12 ngày",
    statusTone: "gray",
    detail: "Quét mã VNPAY-QR hoặc thanh toán qua cổng VNPAY trực tiếp tại bước Giỏ hàng.",
  },
  {
    id: "namabank",
    badgeText: "NAM Á",
    badgeBg: "#facc15",
    badgeColor: "#1e3a8a",
    title: "Giảm tối đa 1 triệu khi thanh toán qua thẻ tín dụng Nam Á Bank",
    statusLabel: "Kết thúc sau 12 ngày",
    statusTone: "gray",
    detail: "Áp dụng cho chủ thẻ tín dụng quốc tế Nam Á Bank thanh toán trực tuyến đơn từ 15 triệu đồng.",
  },
  {
    id: "vib",
    badgeText: "VIB",
    badgeBg: "#1d4ed8",
    badgeColor: "#ffffff",
    title: "Nhận E-voucher đến 1 triệu khi mở thẻ tín dụng VIB",
    statusLabel: "Đang diễn ra",
    statusTone: "green",
    detail: "Ưu đãi hoàn tiền & E-voucher dành riêng cho khách hàng Smember đăng ký thẻ VIB Online Plus 2in1.",
  },
];

export function ProductDetailClient({
  product,
  initialReviews,
  branches,
  fitScores,
  bundles,
  related,
}: Props) {
  const router = useRouter();
  const {
    user,
    cart,
    selectedCity,
    setSelectedCity,
    addToCart,
    addProductQuickToCart,
    setAppliedVoucherCode,
    compareSlugs,
    toggleCompare,
    wishlistIds,
    toggleWishlist,
    openAiWithPrompt,
    notify,
  } = useApp();

  // Variant selection
  const storages = useMemo(
    () => Array.from(new Set(product.variants.map((v) => v.storage))),
    [product.variants]
  );
  const [selectedStorage, setSelectedStorage] = useState(storages[0] || "");
  const variantsOfStorage = useMemo(
    () => product.variants.filter((v) => v.storage === selectedStorage),
    [product.variants, selectedStorage]
  );
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0]?.id || "");

  const activeVariant = useMemo(() => {
    return (
      variantsOfStorage.find((v) => v.id === selectedVariantId) ||
      variantsOfStorage[0] ||
      product.variants[0]
    );
  }, [variantsOfStorage, selectedVariantId, product.variants]);

  const [activeImage, setActiveImage] = useState(activeVariant?.imageUrl || product.thumbnail);
  const [galleryMode, setGalleryMode] = useState<"video" | "highlights" | "image">(
    product.videoId ? "video" : "highlights"
  );
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [specsModalOpen, setSpecsModalOpen] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [showAllBranches, setShowAllBranches] = useState(false);
  const [selectedCareId, setSelectedCareId] = useState<string | null>(null);
  const [liveVouchers, setLiveVouchers] = useState<VoucherRecord[]>([]);
  const [offerIdx, setOfferIdx] = useState(0);

  useEffect(() => {
    fetch("/api/vouchers", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.vouchers)) setLiveVouchers(d.vouchers);
      })
      .catch(() => {});
  }, []);

  const thumbStripRef = useRef<HTMLDivElement | null>(null);
  const offerStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeVariant?.imageUrl) {
      setActiveImage(activeVariant.imageUrl);
    }
  }, [activeVariant]);

  useEffect(() => {
    setSelectedDistrict("ALL");
    setShowAllBranches(false);
  }, [selectedCity]);

  const activePrice = getEffectiveVariantPrice(product, activeVariant?.price || product.basePrice);
  const activeOriginalPrice = activeVariant?.originalPrice || product.originalPrice;
  const isOutOfStock = !activeVariant || activeVariant.stockTotal <= 0;
  const smemberSave = calcSmemberDiscount(activePrice, user?.smemberTier || "S_NEW", {
    isStudent: user?.isStudent,
    isBusiness: user?.isBusiness,
  });
  const isInstallmentEligible = activePrice >= 3_000_000;
  const isTradeInEligible =
    isInstallmentEligible &&
    ["phone", "laptop", "tablet", "watch"].includes(product.compatibilityProfile.deviceClass);
  const maxTradeInBonus =
    product.brandSlug === "samsung"
      ? 4_000_000
      : product.brandSlug === "apple"
      ? 2_500_000
      : 2_000_000;
  const tradeInFromPrice = Math.max(0, activePrice - Math.min(maxTradeInBonus, Math.round(activePrice * 0.12)));
  const monthlyPay = calcMonthlyInstallment(activePrice, 9, 20);
  const isCompared = compareSlugs.includes(product.slug);
  const isWished = wishlistIds.includes(product.id);

  // Branch & district filters (synced directly to BranchRecord.district!)
  const cityBranches = useMemo(
    () => branches.filter((b) => b.city === selectedCity),
    [branches, selectedCity]
  );

  const districts = useMemo(
    () => Array.from(new Set(cityBranches.map((b) => b.district).filter(Boolean))),
    [cityBranches]
  );

  const filteredBranches = useMemo(() => {
    if (selectedDistrict === "ALL") return cityBranches;
    return cityBranches.filter((b) => b.district === selectedDistrict);
  }, [cityBranches, selectedDistrict]);

  const inStockBranchesCount = useMemo(
    () => cityBranches.filter((br) => (activeVariant?.branchStock?.[br.id] ?? 0) > 0).length,
    [cityBranches, activeVariant]
  );

  const carePackages = useMemo(
    () => buildCarePackagesForProduct(product, activePrice),
    [product, activePrice]
  );
  const selectedCare = useMemo(
    () => carePackages.find((c) => c.id === selectedCareId) || null,
    [carePackages, selectedCareId]
  );

  const specEntries = useMemo(() => Object.entries(product.specs || {}), [product.specs]);
  const previewSpecs = useMemo(() => specEntries.slice(0, 8), [specEntries]);
  const allThumbImages = useMemo(
    () =>
      Array.from(
        new Set(
          [product.thumbnail, ...product.gallery, ...product.variants.map((v) => v.imageUrl)].filter(
            Boolean
          )
        )
      ),
    [product.thumbnail, product.gallery, product.variants]
  );

  // Escape key closes modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSpecsModalOpen(false);
        setInstallmentOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Child module triggers & live rating count state
  const [explainTrigger, setExplainTrigger] = useState(0);
  const [reviews, setReviews] = useState<ReviewRecord[]>(initialReviews);
  const [installmentOpen, setInstallmentOpen] = useState(false);

  const trustedReviewsList = useMemo(() => reviews.filter((r) => !r.aiFlagged), [reviews]);

  const handleAddActiveToCart = (goToCart = false) => {
    if (!activeVariant || activeVariant.stockTotal <= 0) {
      notify("Phiên bản này hiện tạm hết hàng — vui lòng chọn màu hoặc dung lượng khác", "error");
      return;
    }
    addToCart({
      productId: product.id,
      slug: product.slug,
      variantId: activeVariant.id,
      sku: activeVariant.sku,
      productName: product.name,
      variantLabel: `${activeVariant.storage} - ${activeVariant.colorName}`,
      imageUrl: activeVariant.imageUrl || product.thumbnail,
      unitPrice: activePrice,
      originalPrice: activeOriginalPrice,
      quantity: 1,
      warrantyPackage: selectedCare
        ? { id: selectedCare.id, title: selectedCare.title, price: selectedCare.price }
        : undefined,
    });
    if (goToCart) {
      router.push("/gio-hang");
    }
  };

  const handleAddComboBundle = (b: BundleItem) => {
    if (!activeVariant || activeVariant.stockTotal <= 0) {
      notify("Thiết bị chính hiện tạm hết hàng nên chưa thể ghép Combo", "error");
      return;
    }
    const inStockAccIdx = b.product.variants.findIndex((v) => v.stockTotal > 0);
    if (inStockAccIdx === -1) {
      notify(`Phụ kiện ${b.product.name} hiện tạm hết hàng`, "error");
      return;
    }
    const mainInCart = cart.some((c) => c.productId === product.id);
    const accAlreadyInCart = cart.some((c) => c.productId === b.product.id);
    if (!mainInCart) {
      addToCart({
        productId: product.id,
        slug: product.slug,
        variantId: activeVariant.id,
        sku: activeVariant.sku,
        productName: product.name,
        variantLabel: `${activeVariant.storage} - ${activeVariant.colorName}`,
        imageUrl: activeVariant.imageUrl || product.thumbnail,
        unitPrice: activePrice,
        originalPrice: activeOriginalPrice,
        quantity: 1,
        warrantyPackage: selectedCare
          ? { id: selectedCare.id, title: selectedCare.title, price: selectedCare.price }
          : undefined,
      });
    }
    addProductQuickToCart(b.product, inStockAccIdx);
    if (accAlreadyInCart) {
      notify("Đã tăng số lượng phụ kiện trong giỏ (ưu đãi Combo áp dụng 1 suất/SKU phụ kiện)");
    } else {
      notify(
        `Đã thêm Combo phụ kiện vào giỏ — tự động giảm thêm ${formatVnd(b.bundleDiscount)} tại trang Thanh toán!`
      );
    }
  };

  const maxBundleSave = bundles.reduce((m, b) => Math.max(m, b.bundleDiscount), 0);

  // Always derive live rating directly from trustedReviewsList so newly posted reviews reflect immediately
  const displayRatingAvg = useMemo(() => {
    if (trustedReviewsList.length > 0) {
      return Number(
        (
          trustedReviewsList.reduce((s, r) => s + r.rating, 0) / trustedReviewsList.length
        ).toFixed(1)
      );
    }
    return product.ratingAvg > 0 ? product.ratingAvg : null;
  }, [trustedReviewsList, product.ratingAvg]);

  const compareHref = related[0]
    ? `/so-sanh?items=${encodeURIComponent(`${product.slug},${related[0].slug}`)}`
    : `/so-sanh?items=${encodeURIComponent(product.slug)}`;

  const isApple = product.brandSlug === "apple";
  const boxText =
    product.categorySlug === "dien-thoai"
      ? "Điện thoại, Sách hướng dẫn, Cáp Type C"
      : product.categorySlug === "may-tinh-bang"
      ? "Máy tính bảng, Sách hướng dẫn, Cáp Type C"
      : product.categorySlug === "laptop"
      ? "Laptop, Sạc chuẩn hãng, Sách hướng dẫn"
      : "Sản phẩm chính hãng nguyên seal, Sách hướng dẫn, Phụ kiện theo hộp";

const handleImgFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    if (el.dataset.fb) return;
    el.dataset.fb = "1";
    el.src = FALLBACK_PRODUCT_IMG;
  };

  const stickyShortName = `${product.name.split("|")[0].trim()}${
    activeVariant?.colorName ? `-${activeVariant.colorName}` : ""
  }`;

  return (
    <div className="cps-container py-4 pb-28 space-y-5">
      {/* Breadcrumb */}
      <nav className="text-xs text-[#71717a] flex items-center gap-1.5 flex-wrap">
        <Link href="/" className="hover:text-[#d70018]">
          Trang chủ
        </Link>
        <span>/</span>
        <Link href={`/tim-kiem?category=${product.categorySlug}`} className="hover:text-[#d70018]">
          {product.categoryName}
        </Link>
        <span>/</span>
        <Link href={`/tim-kiem?brand=${product.brandSlug}`} className="hover:text-[#d70018]">
          {product.brandName}
        </Link>
        <span>/</span>
        <span className="text-[#18181b] font-medium">{product.name}</span>
      </nav>

      {/* ================= TITLE, RATING & BLUE ACTION ROW (EXACT CELLPHONES STYLE) ================= */}
      <div className="space-y-2 pb-1">
        <h1 className="text-[20px] sm:text-[22px] font-bold text-[#18181b] leading-snug tracking-[-0.01em]">
          {product.name}
        </h1>

        <div className="flex items-center gap-1.5 text-[14px]">
          <Star className="w-4 h-4 fill-[#fbbf24] text-[#fbbf24]" />
          {displayRatingAvg !== null ? (
            <>
              <span className="font-bold text-[#18181b]">{displayRatingAvg.toFixed(1)}</span>
              <a href="#ai-reviews" className="text-[#71717a] hover:text-[#2563eb] font-normal">
                ({trustedReviewsList.length} đánh giá)
              </a>
            </>
          ) : (
            <span className="text-[#71717a] text-xs">Chưa có đánh giá</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-medium text-[#2563eb]">
          <a href="#mo-ta" className="inline-flex items-center gap-1.5 hover:underline">
            <FileText className="w-4 h-4 stroke-[1.75]" />
            <span>Mô tả</span>
          </a>
          <span className="text-[#d4d4d8]">|</span>
          <a href="#thong-so" className="inline-flex items-center gap-1.5 hover:underline">
            <Cpu className="w-4 h-4 stroke-[1.75]" />
            <span>Thông số</span>
          </a>
          <span className="text-[#d4d4d8]">|</span>
          <button
            type="button"
            onClick={() => toggleCompare(product.slug, product.name)}
            className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 stroke-[1.75]" />
            <span>{isCompared ? "Đã so sánh" : "So sánh"}</span>
          </button>
          <span className="text-[#d4d4d8]">|</span>
          <a href="#goi-bao-hanh" className="inline-flex items-center gap-1.5 hover:underline">
            <ShieldCheck className="w-4 h-4 stroke-[1.75]" />
            <span>Bảo hành</span>
          </a>
          <span className="text-[#d4d4d8]">|</span>
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 stroke-[1.75] ${isWished ? "fill-[#d70018] text-[#d70018]" : ""}`}
            />
            <span className={isWished ? "text-[#d70018]" : ""}>Yêu thích</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openAiWithPrompt(
                `Phân tích nhanh ưu nhược điểm của ${product.name} và so xem tầm giá ${formatVnd(activePrice)} có lựa chọn nào khác đáng cân nhắc không?`
              )
            }
            className="ml-auto sm:ml-2 px-2.5 py-0.5 rounded-full bg-[#fbe6e8] text-[#d70018] hover:bg-[#f3b0b7]/60 inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Hỏi S-Ant AI</span>
          </button>
        </div>
      </div>

      {/* ================= 2-COLUMN MAIN PDP GRID ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ================= LEFT COLUMN (7 cols) ================= */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. MAIN GALLERY STAGE + THUMBNAIL STRIP (EXACT SCREENSHOT 1 & 2) */}
          <div className="space-y-3">
            <div className="relative h-[300px] sm:h-[380px] rounded-[16px] overflow-hidden border border-[#e4e4e7] bg-white flex items-center justify-center">
              {galleryMode === "video" && product.videoId ? (
                videoPlaying ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${product.videoId}?autoplay=1`}
                    title={product.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setVideoPlaying(true)}
                    className="relative w-full h-full bg-black flex items-center justify-center group cursor-pointer"
                  >
                    <img
                      src={`https://img.youtube.com/vi/${product.videoId}/maxresdefault.jpg`}
                      alt={`Video ${product.name}`}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <span className="absolute w-[68px] h-[48px] rounded-[12px] bg-[#ff0000] text-white flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
                      <Play className="w-7 h-7 fill-white ml-0.5" />
                    </span>
                  </button>
                )
              ) : galleryMode === "highlights" ? (
                /* EXACT CELLPHONES PINK-TO-PEACH GRADIENT "TÍNH NĂNG NỔI BẬT" HERO BOX */
                <div
                  className="w-full h-full p-5 sm:p-7 flex flex-col sm:flex-row items-center gap-5 sm:gap-6"
                  style={{
                    background:
                      "linear-gradient(95deg, #df4e84 0%, #ea778b 50%, #f5a582 100%)",
                  }}
                >
                  <div className="bg-white rounded-[16px] p-3 w-[130px] h-[130px] sm:w-[195px] sm:h-[195px] flex items-center justify-center shrink-0 shadow-md">
                    <img
                      src={activeImage}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0 h-full flex flex-col justify-center text-white">
                    <h2 className="text-[15px] sm:text-[18px] font-extrabold uppercase tracking-wide mb-2.5 text-center sm:text-left">
                      TÍNH NĂNG NỔI BẬT
                    </h2>
                    <ul className="space-y-2.5 text-[12.5px] sm:text-[13.5px] leading-[1.55] text-white/95 max-h-[165px] sm:max-h-[250px] overflow-y-auto pr-2">
                      {(product.highlights.length > 0
                        ? product.highlights
                        : [product.shortDescription]
                      ).map((h, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-white/75 shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <img
                  src={activeImage}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={handleImgFallback}
                  className="max-h-full max-w-full object-contain p-6"
                />
              )}
            </div>

            {/* Thumbnail Strip (Exact Screenshot 1: Square tiles + right arrow) */}
            <div className="relative">
              <div
                ref={thumbStripRef}
                className="flex items-center gap-2 overflow-x-auto pb-1 pr-10 scroll-smooth"
              >
                {product.videoId && (
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryMode("video");
                      setVideoPlaying(false);
                    }}
                    className={`w-[68px] h-[68px] rounded-[10px] bg-white flex flex-col items-center justify-center gap-1 text-[11px] font-medium shrink-0 cursor-pointer transition ${
                      galleryMode === "video"
                        ? "border-[1.5px] border-[#d70018] text-[#18181b]"
                        : "border border-[#e4e4e7] text-[#52525b] hover:border-[#a1a1aa]"
                    }`}
                  >
                    <PlaySquare className="w-5 h-5 stroke-[1.6] text-[#3f3f46]" />
                    <span>Video</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setGalleryMode("highlights");
                    setVideoPlaying(false);
                  }}
                  className={`w-[68px] h-[68px] rounded-[10px] bg-white flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium shrink-0 cursor-pointer text-center leading-[1.2] px-1 transition ${
                    galleryMode === "highlights"
                      ? "border-[1.5px] border-[#d70018] text-[#18181b]"
                      : "border border-[#e4e4e7] text-[#52525b] hover:border-[#a1a1aa]"
                  }`}
                >
                  <Star className="w-5 h-5 stroke-[1.6] text-[#3f3f46]" />
                  <span>Tính năng nổi bật</span>
                </button>

                {allThumbImages.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImage(img);
                      setGalleryMode("image");
                      setVideoPlaying(false);
                    }}
                    className={`w-[68px] h-[68px] rounded-[10px] p-1 bg-white shrink-0 cursor-pointer transition ${
                      galleryMode === "image" && activeImage === img
                        ? "border-[1.5px] border-[#d70018]"
                        : "border border-[#e4e4e7] hover:border-[#a1a1aa]"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Ảnh ${idx + 1} ${product.name}`}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-full h-full object-contain rounded-[6px]"
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Cuộn ảnh tiếp theo"
                onClick={() => thumbStripRef.current?.scrollBy({ left: 220, behavior: "smooth" })}
                className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-md border border-[#e4e4e7] text-[#3f3f46] hover:text-[#d70018] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2. CAM KẾT SẢN PHẨM (EXACT SCREENSHOT 3: 2x2 #f7f7f8 CARDS + TOP-LEFT RED ICON BADGE) */}
          <section className="space-y-3">
            <h2 className="text-[16px] font-bold text-[#18181b]">Cam kết sản phẩm</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px] leading-[1.55] text-[#27272a]">
              <div className="p-3.5 rounded-[12px] bg-[#f7f7f8] space-y-2.5">
                <span className="w-7 h-7 rounded-[7px] bg-[#d70018] text-white flex items-center justify-center">
                  <Smartphone className="w-4 h-4 stroke-[2]" />
                </span>
                <p>Mới, đầy đủ phụ kiện từ nhà sản xuất</p>
              </div>

              <div className="p-3.5 rounded-[12px] bg-[#f7f7f8] space-y-2.5">
                <span className="w-7 h-7 rounded-[7px] bg-[#d70018] text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 stroke-[2]" />
                </span>
                <div className="space-y-1">
                  <p>
                    1 ĐỔI 1 trong 30 ngày nếu có lỗi phần cứng nhà sản xuất. Bảo hành 12 tháng tại
                    trung tâm bảo hành chính hãng {isApple ? "Apple: CareS.vn" : product.brandName}{" "}
                    <Link href="/bao-hanh" className="text-[#2563eb] font-medium hover:underline">
                      Xem chi tiết
                    </Link>
                  </p>
                  <p>
                    Xem thông tin kích hoạt bảo hành các sản phẩm {product.brandName}{" "}
                    <Link href="/bao-hanh" className="text-[#2563eb] font-medium hover:underline">
                      Chi tiết tại đây
                    </Link>
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-[12px] bg-[#f7f7f8] space-y-2.5">
                <span className="w-7 h-7 rounded-[7px] bg-[#d70018] text-white flex items-center justify-center">
                  <Cpu className="w-4 h-4 stroke-[2]" />
                </span>
                <p>{boxText}</p>
              </div>

              <div className="p-3.5 rounded-[12px] bg-[#f7f7f8] space-y-2.5">
                <span className="w-7 h-7 rounded-[7px] bg-[#d70018] text-white flex items-center justify-center">
                  <Tag className="w-4 h-4 stroke-[2]" />
                </span>
                <p>
                  Giá sản phẩm <strong className="font-bold text-[#18181b]">đã bao gồm thuế VAT</strong>, có
                  hỗ trợ{" "}
                  <button
                    type="button"
                    onClick={() =>
                      notify(
                        "CellphoneS xuất hóa đơn VAT điện tử đầy đủ và hỗ trợ hoàn thuế Tax Refund tại sân bay quốc tế.",
                        "info"
                      )
                    }
                    className="text-[#2563eb] font-medium hover:underline cursor-pointer"
                  >
                    hoàn thuế VAT - Tax Refund
                  </button>{" "}
                  cho khách du lịch.
                </p>
              </div>
            </div>
          </section>

          {/* 3. THÔNG SỐ KỸ THUẬT (EXACT SCREENSHOT 3: BORDERED 2-COLUMN TABLE + "Xem tất cả >") */}
          <section id="thong-so" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[#18181b]">Thông số kỹ thuật</h2>
              <button
                type="button"
                onClick={() => setSpecsModalOpen(true)}
                className="text-[13px] font-medium text-[#2563eb] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>Xem tất cả</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-[12px] border border-[#e4e4e7] overflow-hidden bg-white">
              <table className="w-full border-collapse">
                <tbody>
                  {previewSpecs.map(([k, v], i) => {
                    const isLast = i === previewSpecs.length - 1;
                    return (
                      <tr key={k}>
                        <td
                          className={`w-[37%] px-4 py-3 text-[13px] font-medium text-[#3f3f46] bg-[#f7f7f8] border-r border-[#e4e4e7] align-top ${
                            isLast ? "" : "border-b"
                          }`}
                        >
                          {k}
                        </td>
                        <td
                          className={`px-4 py-3 text-[13px] font-normal text-[#18181b] bg-white align-top ${
                            isLast ? "" : "border-b border-[#e4e4e7]"
                          }`}
                        >
                          {v}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. AI SUITE #2: AI FIT SCORE & SPEC EXPLAINER */}
          <ProductAiFitCard
            product={product}
            fitScores={fitScores}
            activePrice={activePrice}
            isOutOfStock={isOutOfStock}
            explainTrigger={explainTrigger}
            onAddToCartNow={() => handleAddActiveToCart(true)}
          />

          {/* 5. MÔ TẢ & ĐÁNH GIÁ CHI TIẾT SẢN PHẨM */}
          {(product.shortDescription || product.description) && (
            <section id="mo-ta" className="rounded-[14px] border border-[#e4e4e7] bg-white p-4 space-y-2.5 text-[13px]">
              <h2 className="text-[15px] font-bold text-[#18181b] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#d70018]" />
                <span>Đặc điểm nổi bật & Mô tả sản phẩm</span>
              </h2>
              {product.shortDescription && (
                <p className="font-semibold text-[#18181b] leading-relaxed">{product.shortDescription}</p>
              )}
              {product.description && product.description !== product.shortDescription && (
                <p className="text-[#52525b] leading-relaxed whitespace-pre-line">{product.description}</p>
              )}
            </section>
          )}
        </div>

        {/* ================= RIGHT COLUMN (5 cols) ================= */}
        <div className="lg:col-span-5 space-y-4">
          {/* 1. PRICE & INSTALLMENT BOX */}
          <div className="rounded-[14px] border border-[#bfd7fe] bg-gradient-to-b from-[#eff6ff] to-white p-4">
            {isInstallmentEligible ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                <div>
                  <div className="text-xl sm:text-[22px] font-extrabold text-[#18181b]">
                    {formatVnd(activePrice)}
                  </div>
                  {activeOriginalPrice > activePrice && (
                    <div className="text-xs text-[#a1a1aa] line-through">
                      {formatVnd(activeOriginalPrice)}
                    </div>
                  )}
                </div>
                <span className="text-[11px] font-medium text-[#a1a1aa]">Hoặc</span>
                <div>
                  <div className="text-base sm:text-lg font-extrabold text-[#18181b]">
                    {formatVnd(monthlyPay)}/tháng
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInstallmentOpen(true);
                    }}
                    className="text-[11px] font-semibold text-[#2563eb] hover:underline cursor-pointer"
                  >
                    Trả trước 20%, 9 tháng 0% »
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-2xl font-extrabold text-[#d70018]">{formatVnd(activePrice)}</div>
                  {activeOriginalPrice > activePrice && (
                    <div className="text-xs text-[#a1a1aa] line-through">
                      {formatVnd(activeOriginalPrice)}
                    </div>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  Giao siêu tốc 2H
                </span>
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-dashed border-[#bfd7fe] flex items-center justify-between text-xs">
              <span>
                <strong className="text-[#18181b]">Smember</strong> giảm thêm đến{" "}
                <strong className="text-[#2563eb]">{formatVnd(smemberSave)}</strong>
              </span>
              <Link
                href={user ? "/gio-hang" : `/dang-nhap?next=${encodeURIComponent(`/san-pham/${product.slug}`)}`}
                className="text-[#d70018] font-bold hover:underline"
              >
                {user ? `Đang áp ${user.smemberTier.replace("_", "-")}` : "Kiểm tra"}
              </Link>
            </div>
          </div>

          {/* 2. PHIÊN BẢN (STORAGE) SELECTOR */}
          <div>
            <p className="text-[14px] font-bold text-[#18181b] mb-2.5">Phiên bản</p>
            <div className="grid grid-cols-3 gap-2">
              {storages.map((st) => {
                const active = st === selectedStorage;
                const variantsInSt = product.variants.filter((v) => v.storage === st);
                const rep = variantsInSt.find((v) => v.stockTotal > 0) || variantsInSt[0];
                const allSoldOut = variantsInSt.every((v) => v.stockTotal <= 0);
                const repPrice =
                  rep &&
                  product.isFlashSale &&
                  product.flashSalePrice &&
                  rep.id === product.variants[0]?.id
                    ? Math.min(product.flashSalePrice, rep.price)
                    : rep?.price;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStorage(st);
                      if (rep) {
                        setSelectedVariantId(rep.id);
                        setActiveImage(rep.imageUrl);
                        setGalleryMode("image");
                        setVideoPlaying(false);
                      }
                    }}
                    className={`relative rounded-[10px] border p-2.5 text-center bg-white transition cursor-pointer ${
                      active
                        ? "border-[#d70018]"
                        : "border-[#e4e4e7] hover:border-[#a1a1aa]"
                    } ${allSoldOut ? "opacity-60" : ""}`}
                  >
                    {active && (
                      <span className="absolute top-0 right-0 w-4 h-4 bg-[#d70018] text-white rounded-tr-[9px] rounded-bl-[8px] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <div className="text-[12.5px] font-bold text-[#18181b]">{st}</div>
                    {allSoldOut ? (
                      <div className="text-[10.5px] text-[#d70018] font-semibold mt-0.5">Hết hàng</div>
                    ) : repPrice !== undefined ? (
                      <div className="text-[11.5px] text-[#52525b] mt-0.5">{formatVnd(repPrice)}</div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. MÀU SẮC (COLOR) SELECTOR (EXACT SCREENSHOT 4) */}
          <div>
            <p className="text-[14px] font-bold text-[#18181b] mb-2.5">Màu sắc</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {variantsOfStorage.map((v) => {
                const active = v.id === activeVariant?.id;
                const soldOut = v.stockTotal <= 0;
                const vPrice =
                  product.isFlashSale && product.flashSalePrice && v.id === product.variants[0]?.id
                    ? Math.min(product.flashSalePrice, v.price)
                    : v.price;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setActiveImage(v.imageUrl);
                      setGalleryMode("image");
                      setVideoPlaying(false);
                    }}
                    className={`relative rounded-[10px] border p-2 bg-white flex items-center gap-2 text-left transition cursor-pointer ${
                      active ? "border-[#d70018]" : "border-[#e4e4e7] hover:border-[#a1a1aa]"
                    } ${soldOut ? "opacity-60" : ""}`}
                  >
                    {active && (
                      <span className="absolute top-0 right-0 w-4 h-4 bg-[#d70018] text-white rounded-tr-[9px] rounded-bl-[8px] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <img
                      src={v.imageUrl}
                      alt={v.colorName}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-8 h-9 object-contain rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#18181b] truncate">{v.colorName}</div>
                      <div className={`text-[11px] ${soldOut ? "text-[#d70018] font-semibold" : "text-[#52525b]"}`}>
                        {soldOut ? "Hết hàng" : formatVnd(vPrice)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. KHUYẾN MÃI ĐI KÈM + THU CŨ LÊN ĐỜI (EXACT SCREENSHOT 4) */}
          <div className="rounded-[12px] border border-[#93c5fd] bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-[#eff6ff] flex items-center gap-2 text-[14px] font-bold text-[#18181b]">
              <Gift className="w-4 h-4 text-[#d70018]" />
              <span>Khuyến mãi đi kèm</span>
            </div>

            <ul className="px-4 py-3.5 space-y-2.5 text-[12.5px] leading-[1.5] text-[#27272a]">
              {(() => {
                const eligibleLiveVouchers = liveVouchers
                  .filter((v) => activePrice >= v.minOrderAmount)
                  .slice(0, 2);
                const voucherPromos = eligibleLiveVouchers.map((v) => ({
                  text: `Nhập mã ${v.code}: ${v.title} (Đơn từ ${formatVnd(v.minOrderAmount)}).`,
                  linkText: "Áp mã ngay",
                  action: () => {
                    setAppliedVoucherCode(v.code);
                    notify(`Đã lưu sẵn mã ${v.code} — sẽ tự động trừ khi bạn vào Giỏ hàng!`);
                  },
                }));
                const extraPromos = isInstallmentEligible
                  ? [
                      {
                        text: "Trả góp 0% lãi suất, kỳ hạn 3–12 tháng, trả trước từ 0%–20% qua thẻ tín dụng hoặc CTTC.",
                        linkText: "Xem chi tiết",
                        action: () => {
                          setInstallmentOpen(true);
                        },
                      },
                      {
                        text: `Ưu đãi thành viên Smember: giảm thêm ${formatVnd(smemberSave)} (tối đa 3% cho S-VIP, cộng thêm S-Student/S-Business).`,
                        linkText: "",
                        action: undefined,
                      },
                    ]
                  : [
                      {
                        text: "Giảm thêm 8% tự động khi mua kèm Điện thoại, Tablet hoặc Laptop tại CellphoneS.",
                        linkText: "",
                        action: undefined,
                      },
                      {
                        text: "Bảo hành chính hãng 1 đổi 1 dài hạn, xuất hóa đơn VAT đầy đủ.",
                        linkText: "",
                        action: undefined,
                      },
                    ];
                return [...voucherPromos, ...extraPromos].slice(0, 4);
              })().map((promo, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#3b82f6] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>
                    {promo.text}{" "}
                    {promo.linkText && promo.action && (
                      <button
                        type="button"
                        onClick={promo.action}
                        className="text-[#2563eb] font-medium hover:underline cursor-pointer"
                      >
                        {promo.linkText}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>

            {isTradeInEligible && (
              <>
                <div className="border-t border-dashed border-[#e4e4e7] mx-4" />
                <div className="p-4 pt-3 space-y-2.5">
                  <div className="flex items-center flex-wrap gap-1.5 text-[12.5px] text-[#27272a]">
                    <ArrowUpCircle className="w-5 h-5 text-[#d70018] fill-[#d70018]/10 shrink-0" />
                    <span>Lên đời chỉ từ</span>
                    <strong className="text-[#2563eb] font-bold">{formatVnd(tradeInFromPrice)}</strong>
                    <span className="text-[#d4d4d8]">|</span>
                    <span>Trợ giá đến</span>
                    <strong className="text-[#d70018] font-bold">{formatVnd(maxTradeInBonus)}</strong>
                  </div>

                  <Link
                    href={`/thu-cu-doi-moi?target=${encodeURIComponent(product.slug)}`}
                    className="rounded-[10px] bg-[#eff6ff] hover:bg-[#dbeafe] px-3 py-2.5 flex items-center justify-between gap-2 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-white border border-[#bfdbfe] text-[#2563eb] flex items-center justify-center shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[12.5px] font-bold text-[#18181b]">
                            Định giá máy chuyên sâu
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#2563eb] text-white text-[10px] font-bold">
                            Mới
                          </span>
                        </div>
                        <p className="text-[11px] text-[#71717a]">Miễn phí • Chỉ 2 phút (AI Vision)</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#2563eb] shrink-0" />
                  </Link>

                  <Link
                    href={`/thu-cu-doi-moi?target=${encodeURIComponent(product.slug)}`}
                    className="rounded-[10px] hover:bg-[#f7f7f8] px-3 py-2 flex items-center justify-between gap-2 transition border border-[#e4e4e7]/70"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                        <ListChecks className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12.5px] font-medium text-[#27272a]">
                        Định giá nhanh theo tình trạng máy
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#2563eb] shrink-0" />
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* 5. PROMO BANNER STRIP (EXACT SCREENSHOT 3: CHỌN TRẢ GÓP 0% | VISA / MASTERCARD / JCB) */}
          {isInstallmentEligible && (
            <button
              type="button"
              onClick={() => {
                setInstallmentOpen(true);
              }}
              className="w-full rounded-[10px] px-4 py-2.5 text-white flex items-center justify-between gap-3 cursor-pointer hover:brightness-105 transition shadow-xs"
              style={{
                background: "linear-gradient(90deg, #d70018 0%, #b40014 55%, #8a0010 100%)",
              }}
            >
              <div className="text-left leading-tight">
                <div className="text-[15px] font-black tracking-tight uppercase">CHỌN TRẢ GÓP 0%</div>
                <div className="text-[11.5px] font-semibold text-white/95 mt-0.5">
                  Trả Trước 0đ | Phụ phí 0đ
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded bg-white text-[#1d4ed8] text-[10px] font-black italic">
                  VISA
                </span>
                <span className="px-2 py-0.5 rounded bg-white text-[#ea580c] text-[10px] font-black">
                  MC
                </span>
                <span className="px-2 py-0.5 rounded bg-white text-[#15803d] text-[10px] font-black">
                  JCB
                </span>
              </div>
            </button>
          )}

          {/* 6. ƯU ĐÃI THANH TOÁN (EXACT SCREENSHOT 3 & 5) */}
          <div id="uu-dai-thanh-toan" className="rounded-[12px] bg-[#f7f7f8] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#18181b]">
                <Gift className="w-4 h-4 text-[#d70018]" />
                <span>Ưu đãi thanh toán</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Ưu đãi trước"
                  onClick={() => {
                    offerStripRef.current?.scrollBy({ left: -240, behavior: "smooth" });
                    setOfferIdx((i) => Math.max(0, i - 1));
                  }}
                  className="w-6 h-6 rounded-full bg-white border border-[#e4e4e7] flex items-center justify-center text-[#52525b] hover:text-[#d70018] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Ưu đãi sau"
                  onClick={() => {
                    offerStripRef.current?.scrollBy({ left: 240, behavior: "smooth" });
                    setOfferIdx((i) => Math.min(PAYMENT_OFFERS.length - 1, i + 1));
                  }}
                  className="w-6 h-6 rounded-full bg-white border border-[#e4e4e7] flex items-center justify-center text-[#52525b] hover:text-[#d70018] cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div
              ref={offerStripRef}
              className="flex gap-2.5 overflow-x-auto pb-1 scroll-smooth"
            >
              {PAYMENT_OFFERS.map((of) => (
                <div
                  key={of.id}
                  className="min-w-[235px] max-w-[235px] rounded-[10px] bg-white border border-[#e4e4e7] p-3 flex flex-col justify-between gap-2 shrink-0"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[9px] font-black text-center leading-tight whitespace-pre-line shrink-0"
                      style={{ backgroundColor: of.badgeBg, color: of.badgeColor }}
                    >
                      {of.badgeText}
                    </span>
                    <p className="text-[12px] font-medium text-[#18181b] leading-snug line-clamp-2">
                      {of.title}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span
                      className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-medium ${
                        of.statusTone === "green"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-[#f4f4f5] text-[#52525b]"
                      }`}
                    >
                      {of.statusLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => notify(of.detail, "info")}
                      className="text-[11.5px] font-medium text-[#2563eb] hover:underline inline-flex items-center cursor-pointer"
                    >
                      <span>Chi tiết</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-1.5 pt-0.5">
              {PAYMENT_OFFERS.map((of, i) => (
                <span
                  key={of.id}
                  className={`h-1 rounded-full transition-all ${
                    i === offerIdx ? "w-5 bg-[#d70018]" : "w-2 bg-[#d4d4d8]"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* 7. THÔNG TIN VẬN CHUYỂN & CHI NHÁNH CÓ HÀNG (EXACT SCREENSHOT 3 & 5) */}
          <div className="rounded-[12px] bg-[#f7f7f8] p-3.5 space-y-3">
            <h3 className="text-[14px] font-bold text-[#18181b]">Thông tin vận chuyển</h3>

            <div className="space-y-1.5 text-[12.5px]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#2563eb] text-white text-[11px] font-bold">
                  <Truck className="w-3.5 h-3.5" /> 2 Giờ
                </span>
                <span className="text-[#52525b]">
                  Áp dụng một số khu vực tại <strong className="text-[#18181b]">{selectedCity}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => notify(`Đang áp dụng ưu đãi giao nhanh 2H nội thành ${selectedCity}`, "info")}
                className="inline-flex items-center gap-1.5 text-[#2563eb] font-medium hover:underline cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Chọn địa chỉ giao hàng để nhận ưu đãi</span>
              </button>
            </div>

            <div className="border-t border-[#e4e4e7] pt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] font-bold text-[#18181b]">
                    Có <span className="text-[#2563eb]">{inStockBranchesCount}</span> chi nhánh có hàng
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllBranches((s) => !s)}
                    className="text-[12px] font-medium text-[#2563eb] hover:underline cursor-pointer"
                  >
                    {showAllBranches ? "Thu gọn" : "Xem tất cả"}
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    aria-label="Chọn tỉnh thành"
                    value={selectedCity}
                    onChange={(e) =>
                      setSelectedCity(e.target.value as "Hà Nội" | "Hồ Chí Minh" | "Đà Nẵng")
                    }
                    className="h-8 px-2.5 rounded-[8px] border border-[#d4d4d8] bg-white text-xs font-medium text-[#18181b]"
                  >
                    <option value="Hà Nội">Hà Nội</option>
                    <option value="Hồ Chí Minh">Hồ Chí Minh</option>
                    <option value="Đà Nẵng">Đà Nẵng</option>
                  </select>
                  <select
                    aria-label="Chọn quận huyện"
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    className="h-8 px-2 rounded-[8px] border border-[#d4d4d8] bg-white text-xs text-[#52525b] max-w-[115px]"
                  >
                    <option value="ALL">Quận/Huyện</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      notify(`Đang hiển thị cửa hàng gần nhất khu vực ${selectedCity}`, "info")
                    }
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#2563eb] hover:underline cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Vị trí của bạn</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(showAllBranches ? filteredBranches : filteredBranches.slice(0, 2)).map((br) => {
                  const qty = activeVariant?.branchStock?.[br.id] ?? 0;
                  return (
                    <div
                      key={br.id}
                      className="bg-white rounded-[10px] p-3 border border-[#e4e4e7] text-[12px] space-y-2 flex flex-col justify-between"
                    >
                      <p className="text-[#27272a] leading-snug line-clamp-2">{br.address}</p>
                      <div className="flex items-center flex-wrap gap-1.5">
                        <a
                          href={`tel:${br.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fef2f2] text-[#d70018] text-[11px] font-semibold"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{br.phone}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => notify(`Bản đồ chỉ đường: ${br.name} — ${br.address}`, "info")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#e4e4e7] text-[#27272a] text-[11px] font-medium hover:border-[#2563eb] cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Bản đồ</span>
                        </button>
                        <span
                          className={`ml-auto px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            qty > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-zinc-100 text-zinc-500"
                          }`}
                        >
                          {qty > 0 ? `Còn ${qty}` : "Tạm hết"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 8. MAIN 3-BUTTON PURCHASE ROW (EXACT SCREENSHOT 5) */}
          <div
            className={`grid gap-2 ${
              isInstallmentEligible ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[1fr_auto]"
            }`}
          >
            {isInstallmentEligible && (
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  setInstallmentOpen(true);
                }}
                className="h-[54px] px-3.5 rounded-[10px] border border-[#2563eb] bg-white text-[#2563eb] hover:bg-[#eff6ff] text-[13px] font-bold transition cursor-pointer disabled:opacity-50"
              >
                Trả góp 0%
              </button>
            )}
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => handleAddActiveToCart(true)}
              className="h-[54px] px-4 rounded-[10px] text-white text-center shadow-sm cursor-pointer hover:brightness-105 transition disabled:opacity-50"
              style={{
                background: isOutOfStock
                  ? "#71717a"
                  : "linear-gradient(180deg, #e60019 0%, #c40016 100%)",
              }}
            >
              <div className="text-[14.5px] font-extrabold uppercase tracking-wide">
                {isOutOfStock ? "TẠM HẾT HÀNG" : "MUA NGAY"}
              </div>
              <div className="text-[11px] text-white/90 font-normal">
                {isOutOfStock
                  ? "Chọn phiên bản khác hoặc liên hệ 1800.2097"
                  : "Giao nhanh từ 2 giờ hoặc nhận tại cửa hàng"}
              </div>
            </button>
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => handleAddActiveToCart(false)}
              className="h-[54px] px-3.5 rounded-[10px] border border-[#d70018] bg-white text-[#d70018] hover:bg-[#fef2f2] inline-flex items-center justify-center gap-1.5 text-[12.5px] font-bold transition cursor-pointer disabled:opacity-50"
            >
              <ShoppingCart className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Thêm vào giỏ</span>
            </button>
          </div>

          {/* 9. MUA KÈM GIÁ SỐC (EXACT SCREENSHOT 5) */}
          {bundles.length > 0 && (
            <div className="rounded-[12px] border border-[#fde68a] bg-[#fffbeb]/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14.5px] font-bold text-[#18181b] flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#f97316] fill-[#f97316]" />
                  <span>Mua kèm giá sốc</span>
                </h3>
                <a
                  href="#phu-kien-mua-cung"
                  className="text-[12.5px] font-medium text-[#2563eb] hover:underline inline-flex items-center"
                >
                  <span>Xem tất cả</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bundles.slice(0, 2).map((b) => (
                  <button
                    key={b.product.id}
                    type="button"
                    onClick={() => handleAddComboBundle(b)}
                    className="bg-white rounded-[10px] border border-[#e4e4e7] hover:border-[#d70018] p-2.5 flex items-center gap-2.5 text-left transition cursor-pointer"
                  >
                    <img
                      src={b.product.thumbnail}
                      alt={b.product.name}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-11 h-11 object-contain rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#18181b] line-clamp-1">
                        Mua kèm {b.product.brandName}
                      </div>
                      <div className="text-[11.5px] font-semibold text-[#d70018]">
                        Giảm tối đa {formatVnd(b.bundleDiscount)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 10. PHỤ KIỆN MUA CÙNG (EXACT SCREENSHOT 6 + AI SMART BUNDLE) */}
          {bundles.length > 0 && (
            <div id="phu-kien-mua-cung" className="rounded-[12px] bg-[#f7f7f8] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#18181b]">Phụ kiện mua cùng</h3>
                {maxBundleSave > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#eff6ff] text-[#2563eb] text-[10.5px] font-bold">
                    AI Smart Combo -{formatVnd(maxBundleSave)}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {bundles.map((b) => {
                  const effAccPrice =
                    b.product.isFlashSale && b.product.flashSalePrice
                      ? Math.min(b.product.flashSalePrice, b.product.basePrice)
                      : b.product.basePrice;
                  const finalComboPrice =
                    b.bundlePrice ?? Math.max(0, effAccPrice - b.bundleDiscount);
                  const accInStock = b.product.variants.some((v) => v.stockTotal > 0);
                  return (
                    <div
                      key={b.product.id}
                      className="bg-white rounded-[10px] border border-[#e4e4e7] p-3 flex items-center gap-3"
                    >
                      <img
                        src={b.product.thumbnail}
                        alt={b.product.name}
                        referrerPolicy="no-referrer"
                        onError={handleImgFallback}
                        className="w-14 h-14 object-contain rounded shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Link
                          href={`/san-pham/${b.product.slug}`}
                          className="text-[12.5px] font-semibold text-[#18181b] hover:text-[#d70018] line-clamp-2 leading-snug block"
                        >
                          {b.product.name}
                        </Link>
                        <div className="inline-block px-2 py-0.5 rounded-[4px] bg-[#eff6ff] text-[#2563eb] text-[11px] font-medium">
                          Combo giảm thêm {formatVnd(b.bundleDiscount)} · {b.reason}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-[14px] font-bold text-[#d70018]">
                              {formatVnd(finalComboPrice)}
                            </span>
                            {effAccPrice > finalComboPrice && (
                              <span className="text-[11.5px] text-[#a1a1aa] line-through">
                                {formatVnd(effAccPrice)}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!accInStock || isOutOfStock}
                            onClick={() => handleAddComboBundle(b)}
                            className="px-3 py-1 rounded-full bg-[#eff6ff] hover:bg-[#dbeafe] text-[#2563eb] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <span>{accInStock ? "Thêm vào giỏ" : "Hết hàng"}</span>
                            {accInStock && <Plus className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 11. CHỌN GÓI DỊCH VỤ BẢO HÀNH (EXACT SCREENSHOT 6) */}
          <div id="goi-bao-hanh" className="rounded-[12px] bg-[#f7f7f8] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#d70018] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
                <h3 className="text-[15px] font-bold text-[#18181b]">Chọn gói dịch vụ bảo hành</h3>
                <button
                  type="button"
                  aria-label="Thông tin gói bảo hành"
                  onClick={() =>
                    notify(
                      "Gói bảo hành mở rộng S-BuyBack / Rơi vỡ rớt nước có thể đăng ký trực tiếp tại cửa hàng hoặc khi nhận máy.",
                      "info"
                    )
                  }
                  className="text-[#71717a] hover:text-[#2563eb] cursor-pointer"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
              {selectedCare && (
                <button
                  type="button"
                  onClick={() => setSelectedCareId(null)}
                  className="text-[11px] font-semibold text-[#d70018] hover:underline cursor-pointer"
                >
                  Bỏ chọn
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {carePackages.map((pkg) => {
                const active = selectedCareId === pkg.id;
                return (
                  <div
                    key={pkg.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      const next = active ? null : pkg.id;
                      setSelectedCareId(next);
                      notify(
                        next
                          ? `Đã chọn gói "${pkg.title}" (+${formatVnd(pkg.price)} — sẽ cộng vào đơn hàng & tự kích hoạt bảo hành điện tử)`
                          : "Đã bỏ chọn gói bảo hành mở rộng",
                        "info"
                      );
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedCareId(active ? null : pkg.id);
                      }
                    }}
                    className={`relative rounded-[10px] bg-white border p-3 pt-3.5 flex flex-col justify-between gap-2.5 cursor-pointer transition ${
                      active
                        ? "border-[#d70018] bg-[#fef2f2]/35"
                        : "border-[#e4e4e7] hover:border-[#d70018]"
                    }`}
                  >
                    {pkg.featured && (
                      <span className="absolute -top-2 left-2 px-2 py-0.5 rounded-[4px] bg-[#d70018] text-white text-[10px] font-bold shadow-xs">
                        Nổi bật
                      </span>
                    )}
                    {active && (
                      <span className="absolute top-0 right-0 w-4 h-4 bg-[#d70018] text-white rounded-tr-[9px] rounded-bl-[8px] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <p className="text-[12.5px] font-medium text-[#18181b] leading-snug line-clamp-2">
                      {pkg.title}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-bold text-[#d70018]">
                        {formatVnd(pkg.price)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          notify(`${pkg.title}: ${pkg.detail}`, "info");
                        }}
                        className="text-[11.5px] font-medium text-[#2563eb] hover:underline inline-flex items-center cursor-pointer"
                      >
                        <span>Chi tiết</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ================= AI SUITE #5: AI REVIEW INTELLIGENCE ================= */}
      <ProductReviewsSection
        product={product}
        reviews={reviews}
        setReviews={setReviews}
        user={user}
        notify={notify}
      />

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-[#18181b] uppercase">Sản phẩm tương tự</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* ================= STICKY FLOATING BOTTOM PURCHASE BAR (EXACT SCREENSHOT 3 & 4) ================= */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-[900] w-[760px] max-w-[calc(100vw-24px)] bg-white/95 backdrop-blur rounded-[14px] shadow-[0_6px_28px_rgba(0,0,0,0.16)] border border-[#e4e4e7] px-4 py-2.5 hidden md:flex items-center justify-between gap-4 transition-all ${
          compareSlugs.length > 0 ? "bottom-[76px]" : "bottom-3"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={activeImage}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={handleImgFallback}
            className="w-10 h-10 object-contain rounded-[6px] bg-white border border-zinc-100 p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#18181b] truncate">{stickyShortName}</p>
            <p className="text-[11px] text-[#71717a] truncate">{activeVariant?.storage}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-right">
            <div className="text-[15.5px] font-extrabold text-[#d70018] leading-tight">
              {formatVnd(activePrice)}
            </div>
            {activeOriginalPrice > activePrice && (
              <div className="text-[11.5px] text-[#a1a1aa] line-through">
                {formatVnd(activeOriginalPrice)}
              </div>
            )}
          </div>

          {isInstallmentEligible && (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                setInstallmentOpen(true);
              }}
              className="relative px-3.5 py-1.5 rounded-[8px] border border-[#2563eb] text-[#2563eb] bg-white hover:bg-[#eff6ff] text-center leading-tight cursor-pointer disabled:opacity-50"
            >
              <span className="absolute -top-2.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#2563eb] text-white text-[9.5px] font-bold leading-none">
                9 tháng
              </span>
              <div className="text-[12px] font-bold">Trả góp 0%</div>
              <div className="text-[10.5px] font-medium">{formatVnd(monthlyPay)}/tháng</div>
            </button>
          )}

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => handleAddActiveToCart(true)}
            className="h-10 px-5 rounded-[8px] bg-[#d70018] hover:bg-[#b80014] text-white text-[13.5px] font-bold cursor-pointer disabled:opacity-50"
          >
            {isOutOfStock ? "Hết hàng" : "Mua Ngay"}
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => handleAddActiveToCart(false)}
            className="w-10 h-10 rounded-[8px] border border-[#d70018] text-[#d70018] hover:bg-[#fef2f2] flex items-center justify-center cursor-pointer disabled:opacity-50"
            title="Thêm vào giỏ"
            aria-label="Thêm vào giỏ"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ================= FULL TECHNICAL SPECS MODAL ("Xem tất cả >") ================= */}
      <ProductSpecsModal
        open={specsModalOpen}
        productName={product.name}
        specEntries={specEntries}
        compareHref={compareHref}
        onClose={() => setSpecsModalOpen(false)}
        onTriggerAiExplain={() => setExplainTrigger((n) => n + 1)}
      />

      {/* ================= AI INSTALLMENT ADVISOR MODAL ================= */}
      <ProductInstallmentModal
        open={installmentOpen}
        product={product}
        activeVariant={activeVariant}
        activePrice={activePrice}
        isOutOfStock={isOutOfStock}
        isTradeInEligible={isTradeInEligible}
        maxTradeInBonus={maxTradeInBonus}
        onClose={() => setInstallmentOpen(false)}
        onBuyNow={() => handleAddActiveToCart(true)}
        notify={notify}
      />
    </div>
  );
}
