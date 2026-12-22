"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import type { ProductRecord, TradeInEstimateRecord } from "@/types";
import type { TradeInPriceEntry } from "@/data/seed-extras";
import { calcMonthlyInstallment, formatVnd } from "@/lib/format";
import { useApp } from "@/components/AppProvider";

const CONDITION_PRESETS = [
  { label: "Đẹp như mới 99%", text: "Máy đẹp như mới 99%, màn hình không trầy xước, không ám ố, nguyên zin" },
  { label: "Xước dăm nhẹ", text: "Màn hình đẹp không ám ố, viền có xước nhẹ li ti do dùng ốp" },
  { label: "Cấn nhẹ khung viền", text: "Hoạt động ổn định mọi chức năng, khung viền có cấn nhẹ 1 góc nhỏ" },
  { label: "Nứt kính / Trầy sâu", text: "Mặt kính có vết nứt nhẹ nhưng cảm ứng và màn hình vẫn hiển thị bình thường" },
];

const BATTERY_PRESETS = [
  { label: "Pin rất tốt (95%)", val: 95 },
  { label: "Pin tốt (88%)", val: 88 },
  { label: "Pin khá (82%)", val: 82 },
  { label: "Pin cần thay (<80%)", val: 76 },
];

function getEffectivePrice(p: ProductRecord): number {
  return p.isFlashSale && p.flashSalePrice
    ? Math.min(p.flashSalePrice, p.basePrice)
    : p.basePrice;
}

function TradeInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cart, setTradeInSession, addProductQuickToCart, notify } = useApp();

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [tradeInCatalog, setTradeInCatalog] = useState<TradeInPriceEntry[]>([]);
  const [deviceName, setDeviceName] = useState("iPhone 15 Pro Max");
  const [storage, setStorage] = useState("256GB");
  const [batteryHealth, setBatteryHealth] = useState(89);
  const [conditionInput, setConditionInput] = useState(CONDITION_PRESETS[1].text);
  const [targetSlug, setTargetSlug] = useState(searchParams.get("target") || "iphone-18-pro");
  const [imagePreview, setImagePreview] = useState<string>("");
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [loading, setLoading] = useState(false);
  const [errorCard, setErrorCard] = useState<{ message: string; suggestion?: string } | null>(null);

  const [result, setResult] = useState<{
    estimate: TradeInEstimateRecord;
    totalTradeInCredit: number;
    targetProduct: ProductRecord | null;
    targetEffectivePrice: number | null;
    amountToPay: number | null;
  } | null>(null);

  useEffect(() => {
    fetch("/api/trade-in/catalog", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = (d.devices || []) as TradeInPriceEntry[];
        setTradeInCatalog(list);
        if (list.length > 0 && !list.some((x) => x.device === deviceName)) {
          setDeviceName(list[0].device);
        }
      })
      .catch(() => {});
    fetch("/api/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = (d.products || []) as ProductRecord[];
        const eligible = list.filter(
          (p) =>
            ["dien-thoai", "laptop", "may-tinh-bang", "dong-ho"].includes(p.categorySlug) &&
            getEffectivePrice(p) >= 3_000_000
        );
        setProducts(eligible);
        if (eligible.length > 0 && !eligible.some((p) => p.slug === targetSlug)) {
          setTargetSlug(eligible[0].slug);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorCard(null);
    if (!file.type.startsWith("image/")) {
      setErrorCard({ message: "Vui lòng chỉ tải tệp hình ảnh (JPG, PNG hoặc WebP)." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorCard({ message: "Ảnh vượt quá 10MB — anh/chị chọn ảnh nhẹ hơn giúp em nhé." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 900 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImagePreview(canvas.toDataURL("image/jpeg", 0.82));
        setImageMimeType("image/jpeg");
      };
      img.onerror = () => setErrorCard({ message: "Không đọc được tệp ảnh này — anh/chị thử ảnh khác nhé." });
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const loadSampleImage = async () => {
    try {
      const resp = await fetch("/images/prod-iphone-silver.jpg");
      const blob = await resp.blob();
      const b64 = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onloadend = () => resolve(String(r.result));
        r.readAsDataURL(blob);
      });
      setImagePreview(b64);
      setImageMimeType(blob.type || "image/jpeg");
      setErrorCard(null);
      notify("Đã nạp ảnh mẫu máy cũ để trải nghiệm thẩm định AI!", "info");
    } catch {
      notify("Không tải được ảnh mẫu lúc này", "error");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorCard(null);
    try {
      const res = await fetch("/api/ai/trade-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceName,
          storage,
          batteryHealth,
          conditionInput,
          targetProductId: targetSlug,
          imageBase64: imagePreview || undefined,
          imageMimeType: imagePreview ? imageMimeType : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.rejected) {
        setResult(null);
        setErrorCard({
          message:
            data.error ||
            "Không thể thẩm định thiết bị này — anh/chị vui lòng kiểm tra lại thông tin & hình ảnh máy cũ.",
          suggestion: data.suggestion,
        });
        return;
      }
      setResult(data);
    } catch {
      setErrorCard({ message: "Kết nối tạm gián đoạn — anh/chị vui lòng bấm định giá lại nhé." });
    } finally {
      setLoading(false);
    }
  };

  const handleApplyAndUpgrade = () => {
    if (!result) return;
    setTradeInSession({
      estimateId: result.estimate.id,
      deviceName: result.estimate.deviceName,
      storage: result.estimate.storage,
      aiGrade: result.estimate.aiGrade,
      estimatedValue: result.estimate.estimatedValue,
      bonusSubsidy: result.estimate.bonusSubsidy,
      totalCredit: result.totalTradeInCredit,
    });
    if (result.targetProduct) {
      const alreadyInCart = cart.some((item) => item.productId === result.targetProduct!.id);
      if (!alreadyInCart) {
        addProductQuickToCart(result.targetProduct, 0);
      }
    }
    notify(`Đã áp suất trợ giá Thu cũ ${formatVnd(result.totalTradeInCredit)} vào giỏ hàng!`);
    router.push("/gio-hang");
  };

  const renderSeverityIcon = (sev?: "good" | "minor" | "damaged") => {
    if (sev === "damaged") return <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />;
    if (sev === "minor") return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
    return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />;
  };

  const getGradeBadgeStyle = (grade: string) => {
    if (grade.includes("Loại 1")) return "bg-emerald-100 text-emerald-800";
    if (grade.includes("Loại 2")) return "bg-blue-100 text-blue-800";
    if (grade.includes("Loại 3")) return "bg-amber-100 text-amber-900";
    return "bg-red-100 text-red-800";
  };

  const targetDisplayPrice =
    result?.targetEffectivePrice ??
    (result?.targetProduct ? getEffectivePrice(result.targetProduct) : 0);

  return (
    <div className="cps-container py-5 space-y-6">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#071011] via-[#5a000a] to-[#d70018] text-white p-6 space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDBC] text-[#990011] text-[11px] font-black">
          <Camera className="w-3.5 h-3.5" /> THU CŨ LÊN ĐỜI AI · TRỢ GIÁ ĐẾN 4.000.000Đ
        </span>
        <h1 className="text-xl sm:text-2xl font-black">
          Thu Cũ Đổi Mới — Định Giá Minh Bạch Trong 10 Giây
        </h1>
        <p className="text-xs sm:text-sm text-zinc-200 max-w-2xl leading-relaxed">
          Chụp ảnh máy cũ của anh/chị — AI tự động thẩm định ngoại hình màn hình, khung viền, cụm camera và báo ngay số tiền bù lên đời siêu tiết kiệm (hỗ trợ trả góp 0% phần tiền bù).
        </p>

        {/* 3-Step Trust Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-[11.5px]">
          <div className="px-3 py-2 rounded-xl bg-white/10 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#FFFDBC] shrink-0" />
            <span><strong>Giữ giá 7 ngày</strong> sau khi thẩm định online</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white/10 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FFFDBC] shrink-0" />
            <span><strong>Kiểm tra 5 phút</strong> minh bạch, không ép giá</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white/10 flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#FFFDBC] shrink-0" />
            <span><strong>Chuyển dữ liệu miễn phí</strong> 100% tại cửa hàng</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white rounded-2xl border border-zinc-200 cps-card-shadow p-5 space-y-4 text-xs"
        >
          <h2 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#d70018]" /> 1. Khai báo máy cũ & Tải ảnh thẩm định
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-zinc-700 block mb-1">Dòng máy cũ</label>
              <select
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
              >
                {tradeInCatalog.map((d) => (
                  <option key={d.device} value={d.device}>
                    {d.device} (Thu đến {formatVnd(d.basePrice)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold text-zinc-700 block mb-1">Dung lượng</label>
              <select
                value={storage}
                onChange={(e) => setStorage(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
              >
                <option value="64GB">64GB</option>
                <option value="128GB">128GB</option>
                <option value="256GB">256GB</option>
                <option value="512GB">512GB</option>
                <option value="1TB">1TB</option>
                <option value="2TB">2TB</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <label className="font-bold text-zinc-700">Tình trạng Pin (%)</label>
              <span className="font-black text-[#d70018]">{batteryHealth}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              value={batteryHealth}
              onChange={(e) => setBatteryHealth(Number(e.target.value))}
              className="w-full accent-[#d70018]"
            />
            <div className="flex flex-wrap gap-1.5">
              {BATTERY_PRESETS.map((bp) => (
                <button
                  key={bp.val}
                  type="button"
                  onClick={() => setBatteryHealth(bp.val)}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer ${
                    Math.abs(batteryHealth - bp.val) <= 2
                      ? "border-[#d70018] bg-[#fbe6e8] text-[#d70018]"
                      : "border-zinc-200 bg-[#f7f7f8] text-zinc-600 hover:border-zinc-400"
                  }`}
                >
                  {bp.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-zinc-700 block">Mô tả ngoại hình / chức năng</label>
            <div className="flex flex-wrap gap-1.5">
              {CONDITION_PRESETS.map((cp) => (
                <button
                  key={cp.label}
                  type="button"
                  onClick={() => setConditionInput(cp.text)}
                  className={`px-2.5 py-1 rounded-full border text-[10.5px] font-semibold cursor-pointer ${
                    conditionInput === cp.text
                      ? "border-[#d70018] bg-[#fbe6e8] text-[#d70018]"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-[#d70018]"
                  }`}
                >
                  {cp.label}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={conditionInput}
              onChange={(e) => setConditionInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-zinc-300 focus:outline-none focus:border-[#d70018]"
            />
          </div>

          {/* Photo Upload for AI Vision */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-bold text-zinc-700">Ảnh thực tế máy cũ (thẩm định trầy xước)</label>
              <div className="flex items-center gap-3">
                {imagePreview && (
                  <button
                    type="button"
                    onClick={() => setImagePreview("")}
                    className="text-zinc-500 hover:text-[#d70018] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Xóa ảnh
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadSampleImage()}
                  className="text-[#2570eb] font-bold hover:underline cursor-pointer"
                >
                  Dùng ảnh mẫu
                </button>
              </div>
            </div>
            <label className="border-2 border-dashed border-zinc-300 hover:border-[#d70018] rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer bg-[#f7f7f8]">
              {imagePreview ? (
                <img src={imagePreview} alt="Ảnh máy cũ" className="max-h-36 object-contain rounded-lg mb-2" />
              ) : (
                <Upload className="w-7 h-7 text-[#d70018] mb-1.5" />
              )}
              <span className="font-bold text-zinc-800">
                {imagePreview ? "Đã tải ảnh — Bấm để đổi ảnh khác" : "Tải ảnh mặt trước / sau / khung viền máy"}
              </span>
              <span className="text-[10.5px] text-zinc-500 mt-0.5">
                Tháo ốp lưng & chụp nơi đủ sáng để AI định giá cao nhất
              </span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>

          <div>
            <label className="font-bold text-zinc-700 block mb-1">Chọn máy mới muốn lên đời</label>
            <select
              value={targetSlug}
              onChange={(e) => setTargetSlug(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.name.split("|")[0].trim()} — {formatVnd(getEffectivePrice(p))}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl cps-cta-gradient text-white text-sm font-black flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#FFFDBC]" />
            )}
            <span>{loading ? "AI đang thẩm định ngoại hình & tính giá..." : "Định giá Thu cũ bằng AI ngay"}</span>
          </button>
        </form>

        {/* Right AI Valuation Result */}
        <div className="lg:col-span-6 space-y-4">
          {errorCard && (
            <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-5 space-y-2 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-red-900">
                    Chưa thể thẩm định ảnh / thiết bị này
                  </h3>
                  <p className="text-red-800 leading-relaxed">{errorCard.message}</p>
                  {errorCard.suggestion && (
                    <p className="text-red-700 font-semibold pt-1">💡 {errorCard.suggestion}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {!result && !errorCard && (
            <div className="bg-[#f7f7f8] border border-zinc-200 rounded-2xl p-8 text-center space-y-3">
              <Camera className="w-12 h-12 text-[#d70018] mx-auto opacity-80" />
              <h3 className="text-base font-extrabold text-zinc-900">
                Báo cáo định giá Thu cũ AI sẽ hiển thị tại đây
              </h3>
              <p className="text-xs text-zinc-600 max-w-md mx-auto leading-relaxed">
                Chọn dòng máy cũ bên trái (hoặc bấm <strong>Dùng ảnh mẫu</strong>) rồi nhấn <strong>Định giá Thu cũ bằng AI ngay</strong> để xem bảng chiết tính minh bạch, mức trợ giá và số tiền bù lên đời.
              </p>
            </div>
          )}

          {result && (
            <div className="bg-white rounded-2xl border-2 border-[#d70018] shadow-lg p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                <div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-extrabold text-[11px] ${getGradeBadgeStyle(
                      result.estimate.aiGrade
                    )}`}
                  >
                    {result.estimate.aiGrade}
                  </span>
                  <h3 className="text-base font-black text-zinc-900 mt-1">
                    {result.estimate.deviceName} ({result.estimate.storage})
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#fbe6e8] text-[#990011] font-bold text-[10.5px]">
                  Độ tin cậy thẩm định: {result.estimate.aiDamageReport.overallConfidence}%
                </span>
              </div>

              {/* Price Summary Boxes */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#f7f7f8] border border-zinc-200">
                  <div className="text-[11px] text-zinc-500">Giá thu máy cũ</div>
                  <div className="text-base font-black text-zinc-900 mt-0.5">
                    {formatVnd(result.estimate.estimatedValue)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="text-[11px] text-blue-700 font-semibold">Trợ giá lên đời</div>
                  <div className="text-base font-black text-[#2570eb] mt-0.5">
                    + {formatVnd(result.estimate.bonusSubsidy)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#fbe6e8] border border-[#f3b0b7]">
                  <div className="text-[11px] text-[#990011] font-semibold">Tổng khấu trừ</div>
                  <div className="text-base font-black text-[#d70018] mt-0.5">
                    {formatVnd(result.totalTradeInCredit)}
                  </div>
                </div>
              </div>

              {/* Persuasive Upgrade Pitch */}
              {result.estimate.aiDamageReport.upgradePitch && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 leading-relaxed">
                  <strong>✨ Đánh giá từ chuyên viên AI: </strong>
                  {result.estimate.aiDamageReport.upgradePitch.replace(/\*\*/g, "")}
                </div>
              )}

              {/* Transparent Pricing Formula Breakdown */}
              {result.estimate.pricingBreakdown && (
                <div className="p-3 rounded-xl bg-[#f7f7f8] border border-zinc-200 space-y-1 text-[11px]">
                  <p className="font-extrabold text-zinc-800 mb-1">Chiết tính định giá minh bạch:</p>
                  <div className="flex justify-between text-zinc-600">
                    <span>Giá thu chuẩn dòng máy (hệ số {result.estimate.storage}: ×{result.estimate.pricingBreakdown.storageMultiplier})</span>
                    <strong className="text-zinc-900">
                      {formatVnd(Math.round(result.estimate.pricingBreakdown.baseMarketPrice * result.estimate.pricingBreakdown.storageMultiplier))}
                    </strong>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Khấu hao ngoại hình ({result.estimate.aiGrade})</span>
                    <span className="font-semibold text-amber-700">-{result.estimate.pricingBreakdown.conditionPenaltyPct}%</span>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Khấu hao Pin ({result.estimate.batteryHealth}%)</span>
                    <span className="font-semibold text-amber-700">-{result.estimate.pricingBreakdown.batteryPenaltyPct}%</span>
                  </div>
                </div>
              )}

              {/* Vision Damage Breakdown with Severity Icons */}
              <div className="space-y-2">
                <p className="font-extrabold text-zinc-900">Chi tiết kiểm tra ngoại hình:</p>
                <div className="grid grid-cols-1 gap-2">
                  <div className="p-2.5 rounded-xl bg-[#f7f7f8] flex items-start gap-2">
                    {renderSeverityIcon(result.estimate.aiDamageReport.screenSeverity)}
                    <span><strong>Màn hình:</strong> {result.estimate.aiDamageReport.screen}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#f7f7f8] flex items-start gap-2">
                    {renderSeverityIcon(result.estimate.aiDamageReport.frameSeverity)}
                    <span><strong>Khung viền & Lưng:</strong> {result.estimate.aiDamageReport.frame}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#f7f7f8] flex items-start gap-2">
                    {renderSeverityIcon(result.estimate.aiDamageReport.cameraSeverity)}
                    <span><strong>Cụm Camera:</strong> {result.estimate.aiDamageReport.camera}</span>
                  </div>
                </div>
                <ul className="text-[11px] text-zinc-600 space-y-0.5 pl-1">
                  {result.estimate.aiDamageReport.notes.map((n, i) => (
                    <li key={i}>• {n}</li>
                  ))}
                </ul>
              </div>

              {/* Target Machine Upgrade Calc */}
              {result.targetProduct && (
                <div className="p-4 rounded-xl bg-zinc-900 text-white space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={result.targetProduct.thumbnail}
                      alt={result.targetProduct.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 object-contain bg-white rounded-xl p-1 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] text-zinc-400">Lên đời sản phẩm mới:</p>
                      <p className="font-extrabold text-sm truncate">{result.targetProduct.name}</p>
                      <p className="text-xs text-zinc-300">
                        Giá ưu đãi hiện tại: <strong>{formatVnd(targetDisplayPrice)}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-zinc-700 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-zinc-300">Số tiền cần bù dự kiến:</span>
                      <span className="text-xl font-black text-[#FFFDBC]">
                        {formatVnd(result.amountToPay ?? 0)}
                      </span>
                    </div>
                    {(result.amountToPay ?? 0) >= 3_000_000 && (
                      <p className="text-[11px] text-emerald-300 text-right">
                        Hoặc trả góp 0% chỉ từ{" "}
                        <strong>{formatVnd(calcMonthlyInstallment(result.amountToPay ?? 0, 9, 0))}/tháng</strong> (9 tháng)
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyAndUpgrade}
                    className="w-full py-2.5 rounded-xl bg-[#d70018] hover:bg-[#990011] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" /> Giữ suất trợ giá & Lên đời ngay
                  </button>
                  <p className="text-[10px] text-zinc-400 text-center">
                    Giá thu cuối cùng được chốt trực tiếp trong 5 phút khi kỹ thuật viên kiểm tra máy tại cửa hàng CellphoneS.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TradeInPage() {
  return (
    <Suspense fallback={<div className="cps-container py-16 text-center text-sm">Đang tải AI Thu cũ đổi mới...</div>}>
      <TradeInContent />
    </Suspense>
  );
}
