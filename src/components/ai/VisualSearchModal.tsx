"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, Camera, Loader2, Search, Sparkles, Upload, X } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { ProductRecord } from "@/types";
import { formatVnd } from "@/lib/format";

const DEMO_SAMPLES = [
  { label: "Ảnh mẫu iPhone Titan", img: "/images/prod-iphone-burgundy.jpg", hint: "iphone pro titanium" },
  { label: "Ảnh mẫu Laptop Gaming", img: "/images/prod-gaming-laptop.jpg", hint: "laptop gaming rtx" },
  { label: "Ảnh mẫu Tai nghe chụp tai", img: "/images/prod-headphone.jpg", hint: "tai nghe chong on sony" },
];

export function VisualSearchModal() {
  const { visualSearchOpen, setVisualSearchOpen } = useApp();
  const [preview, setPreview] = useState<string>("");
  const [lastImageBase64, setLastImageBase64] = useState<string>("");
  const [hint, setHint] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<{
    isOffTopic?: boolean;
    recognizedLabel: string;
    explanation: string;
    suggestedQueries?: string[];
    aiMode: string;
    results: { product: ProductRecord; score: number; matchReason: string }[];
  } | null>(null);

  if (!visualSearchOpen) return null;

  const resizeImageToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 800;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          if (!img.width || !img.height) {
            reject(new Error("Kích thước ảnh không hợp lệ."));
            return;
          }
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh canvas."));
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = () => reject(new Error("Không thể đọc dữ liệu ảnh này."));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error("Không thể tải tệp ảnh."));
      reader.readAsDataURL(file);
    });

  const runSearch = async (imageBase64: string, queryHint: string) => {
    setLoading(true);
    setResult(null);
    setErrorMsg("");
    try {
      const res = await fetch("/api/ai/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64,
          imageMimeType: "image/jpeg",
          query: queryHint,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể nhận diện hình ảnh lúc này, anh/chị thử lại nhé.");
        return;
      }
      setResult({
        isOffTopic: Boolean(data.isOffTopic),
        recognizedLabel: data.recognizedLabel || "Sản phẩm công nghệ",
        explanation: data.explanation || "",
        suggestedQueries: Array.isArray(data.suggestedQueries) ? data.suggestedQueries : undefined,
        aiMode: data.aiMode || "hybrid-fallback",
        results: Array.isArray(data.results) ? data.results : [],
      });
    } catch {
      setErrorMsg("Kết nối tạm gián đoạn — anh/chị vui lòng thử lại sau giây lát.");
    } finally {
      setLoading(false);
    }
  };

  const processFile = async (file: File) => {
    setErrorMsg("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMsg("Vui lòng chỉ chọn tệp hình ảnh JPG, PNG hoặc WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Ảnh vượt quá 10MB — anh/chị vui lòng chọn ảnh nhẹ hơn nhé.");
      return;
    }
    try {
      const base64 = await resizeImageToBase64(file);
      setPreview(base64);
      setLastImageBase64(base64);
      // Xóa hint demo cũ khi khách tải ảnh riêng lên để tránh trộn nhầm từ khóa mẫu!
      setHint("");
      await runSearch(base64, "");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không đọc được tệp ảnh tải lên.");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    e.target.value = "";
  };

  const handleDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processFile(file);
  };

  const handleSampleClick = async (sample: (typeof DEMO_SAMPLES)[number]) => {
    setPreview(sample.img);
    setHint(sample.hint);
    setErrorMsg("");
    try {
      const resp = await fetch(sample.img);
      const blob = await resp.blob();
      const base64 = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onloadend = () => resolve(String(r.result));
        r.readAsDataURL(blob);
      });
      setLastImageBase64(base64);
      await runSearch(base64, sample.hint);
    } catch {
      setLastImageBase64("");
      await runSearch("", sample.hint);
    }
  };

  const handleHintResubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lastImageBase64 && !hint.trim()) return;
    void runSearch(lastImageBase64, hint);
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="cps-header-gradient text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#FFFDBC]" />
            <div>
              <h3 className="font-extrabold text-sm">Tìm sản phẩm bằng hình ảnh · CellphoneS</h3>
              <p className="text-[11px] text-white/90">
                Tải hoặc kéo thả ảnh điện thoại, laptop, tai nghe hay phụ kiện để nhận diện mẫu giá tốt nhất
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng tìm kiếm bằng hình ảnh"
            onClick={() => setVisualSearchOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => void handleDrop(e)}
              className={`border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition ${
                isDragging
                  ? "border-[#d70018] bg-[#fbe6e8]/50"
                  : "border-zinc-300 hover:border-[#d70018] bg-[#f7f7f8]"
              }`}
            >
              {preview ? (
                <img src={preview} alt="Ảnh tải lên" className="max-h-40 object-contain rounded-lg mb-2" />
              ) : (
                <Upload className="w-8 h-8 text-[#d70018] mb-2" />
              )}
              <span className="text-xs font-bold text-zinc-800">
                {preview ? "Bấm hoặc kéo thả để đổi ảnh khác" : "Chọn hoặc kéo thả ảnh sản phẩm"}
              </span>
              <span className="text-[11px] text-zinc-500 mt-1">Hỗ trợ JPG, PNG, WebP (tối đa 10MB)</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>

            <div className="flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-zinc-700 mb-2">Hoặc thử nhanh với ảnh mẫu:</p>
                <div className="space-y-1.5">
                  {DEMO_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => void handleSampleClick(s)}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 hover:border-[#d70018] hover:bg-[#fbe6e8]/40 text-left text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer"
                    >
                      <img src={s.img} alt={s.label} className="w-8 h-8 object-contain rounded bg-white" />
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <form onSubmit={handleHintResubmit} className="flex gap-1.5">
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="Gợi ý thêm (tầm giá, màu sắc...)"
                  className="flex-1 h-9 px-3 rounded-lg border border-zinc-200 text-xs focus:outline-none focus:border-[#d70018]"
                />
                <button
                  type="submit"
                  disabled={loading || (!lastImageBase64 && !hint.trim())}
                  className="px-3 h-9 rounded-lg bg-zinc-900 hover:bg-[#d70018] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Search className="w-3.5 h-3.5" /> Tìm lại
                </button>
              </form>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading && (
            <div className="py-8 flex flex-col items-center justify-center text-zinc-600 gap-2">
              <Loader2 className="w-7 h-7 text-[#d70018] animate-spin" />
              <p className="text-xs font-semibold">S-Ant AI đang nhận diện thiết bị & tìm deal khớp nhất...</p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-3 pt-2 border-t border-zinc-200">
              <div
                className={`p-3.5 rounded-xl border text-xs ${
                  result.isOffTopic
                    ? "bg-amber-50 border-amber-200"
                    : "bg-[#fbe6e8]/70 border-[#f3b0b7]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-bold flex items-center gap-1.5 ${
                      result.isOffTopic ? "text-amber-900" : "text-[#990011]"
                    }`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0" /> {result.recognizedLabel}
                  </span>
                </div>
                <p className="text-zinc-700 mt-1 leading-relaxed">
                  {result.explanation.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                    part.startsWith("**") && part.endsWith("**") ? (
                      <strong key={idx} className="font-bold text-zinc-900">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
                </p>

                {result.suggestedQueries && result.suggestedQueries.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {result.suggestedQueries.map((sq) => (
                      <Link
                        key={sq}
                        href={`/tim-kiem?q=${encodeURIComponent(sq)}`}
                        onClick={() => setVisualSearchOpen(false)}
                        className="px-2.5 py-1 rounded-full bg-white border border-zinc-200 hover:border-[#d70018] hover:text-[#d70018] text-[11px] font-semibold text-zinc-700 transition"
                      >
                        🔍 {sq}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {result.results.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {result.results.map(({ product, matchReason }) => {
                    const displayPrice =
                      product.isFlashSale && product.flashSalePrice
                        ? Math.min(product.flashSalePrice, product.basePrice)
                        : product.basePrice;
                    return (
                      <Link
                        key={product.id}
                        href={`/san-pham/${product.slug}`}
                        onClick={() => setVisualSearchOpen(false)}
                        className="p-2.5 rounded-xl border border-zinc-200 hover:border-[#d70018] bg-white transition flex flex-col"
                      >
                        <img
                          src={product.thumbnail}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="h-24 w-full object-contain mb-2"
                        />
                        <p className="text-xs font-bold text-zinc-900 line-clamp-2">{product.name}</p>
                        <div className="flex items-baseline gap-1.5 mt-1 flex-wrap">
                          <span className="text-xs font-extrabold text-[#c40016]">
                            {formatVnd(displayPrice)}
                          </span>
                          {product.originalPrice > displayPrice && (
                            <del className="text-[10px] text-zinc-400">
                              {formatVnd(product.originalPrice)}
                            </del>
                          )}
                        </div>
                        {matchReason && (
                          <p className="text-[10.5px] text-zinc-500 mt-1 line-clamp-1">
                            ✦ {matchReason}
                          </p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
