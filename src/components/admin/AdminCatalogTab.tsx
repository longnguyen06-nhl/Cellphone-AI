"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Pencil,
  PlusCircle,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { BrandRecord, CategoryRecord, ProductRecord } from "@/types";
import { formatVnd } from "@/lib/format";
import { FALLBACK_BRANDS, type NotifyFn } from "./types";

interface AdminCatalogTabProps {
  products: ProductRecord[];
  brands: BrandRecord[];
  categories: CategoryRecord[];
  onDataChanged: (invalidateAnalytics?: boolean) => Promise<void>;
  notify: NotifyFn;
}

export function AdminCatalogTab({
  products,
  brands,
  categories,
  onDataChanged,
  notify,
}: AdminCatalogTabProps) {
  const [rawCatalogInput, setRawCatalogInput] = useState(
    "Samsung Galaxy Z Flip8 12GB 256GB màn hình gập 120Hz pin 4500mAh Galaxy AI"
  );
  const [catalogImg, setCatalogImg] = useState("");
  const [catalogImgMime, setCatalogImgMime] = useState("image/jpeg");
  const [autoFilling, setAutoFilling] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [savingProd, setSavingProd] = useState(false);
  const [deletingProdId, setDeletingProdId] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    name: "",
    brandSlug: "samsung",
    categorySlug: "dien-thoai",
    basePrice: 23_990_000,
    originalPrice: 26_990_000,
    storage: "256GB",
    colorName: "Xám Titan",
    shortDescription: "",
    description: "",
    highlightsText: "",
    needTagsText: "Điện thoại AI, Điện thoại gập",
    specsJson:
      '{\n  "Kích thước màn hình": "6.7 inches AMOLED 120Hz",\n  "Chipset": "Snapdragon 8 Elite Gen 2"\n}',
  });

  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    basePrice: 0,
    originalPrice: 0,
    isFlashSale: false,
    flashSalePrice: 0,
    stockTotal: 0,
    highlightsText: "",
    specsJson: "{}",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const handleSpecImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedMimes.includes(file.type)) {
      notify("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP", "error");
      e.target.value = "";
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      notify("Ảnh vượt quá 2.5MB — vui lòng chọn ảnh nhẹ hơn", "error");
      e.target.value = "";
      return;
    }
    setCatalogImgMime(file.type);
    const reader = new FileReader();
    reader.onload = () => setCatalogImg(String(reader.result));
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAutoCatalog = async () => {
    setAutoFilling(true);
    setCatalogError("");
    try {
      const res = await fetch("/api/ai/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: "auto-catalog",
          rawInput: rawCatalogInput,
          imageBase64: catalogImg || undefined,
          imageMimeType: catalogImg ? catalogImgMime : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.rejected) {
        const msg = data.error || "Đầu vào không phải sản phẩm công nghệ hợp lệ.";
        setCatalogError(msg);
        notify(msg, "error");
        return;
      }
      if (data.draft) {
        const d = data.draft;
        setDraft({
          name: d.name || "",
          brandSlug: d.brandSlug || "apple",
          categorySlug: d.categorySlug || "dien-thoai",
          basePrice: Number(d.basePrice) || 19_990_000,
          originalPrice: Number(d.originalPrice) || 22_990_000,
          storage: d.storage || "256GB",
          colorName: d.colorName || "Đen Titan",
          shortDescription: d.shortDescription || "",
          description: d.description || "",
          highlightsText: (d.highlights || []).join("\n"),
          needTagsText: (d.needTags || []).join(", "),
          specsJson: JSON.stringify(d.specs || {}, null, 2),
        });
        notify("AI đã trích xuất hoàn chỉnh thông số kỹ thuật & bài bán hàng SEO!");
      }
    } catch {
      setCatalogError("Lỗi kết nối khi trích xuất sản phẩm bằng AI.");
    } finally {
      setAutoFilling(false);
    }
  };

  const handlePublishProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      notify("Vui lòng bấm AI Tự điền hoặc nhập tên sản phẩm", "error");
      return;
    }

    // Kiểm tra JSON thông số chặt chẽ (KHÔNG lặng lẽ xóa thông số hoặc chuyển object lồng nhau thành [object Object]!)
    let specs: Record<string, string>;
    try {
      const parsed = JSON.parse(draft.specsJson);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("invalid");
      }
      const entries = Object.entries(parsed);
      for (const [, v] of entries) {
        if (v !== null && typeof v === "object") {
          notify("JSON Thông số kỹ thuật chỉ chấp nhận giá trị phẳng (chữ/số), không chứa object hoặc mảng lồng nhau!", "error");
          return;
        }
      }
      specs = Object.fromEntries(
        entries
          .map(([k, v]) => [String(k).trim(), String(v ?? "").trim()])
          .filter(([k, v]) => k.length > 0 && v.length > 0)
      );
    } catch {
      notify("JSON Thông số kỹ thuật đang sai cú pháp — vui lòng kiểm tra lại dấu ngoặc/dấu phẩy!", "error");
      return;
    }

    setSavingProd(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          brandSlug: draft.brandSlug,
          categorySlug: draft.categorySlug,
          basePrice: Number(draft.basePrice),
          originalPrice: Number(draft.originalPrice),
          storage: draft.storage,
          colorName: draft.colorName,
          shortDescription: draft.shortDescription,
          description: draft.description,
          highlights: draft.highlightsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          needTags: draft.needTagsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          specs,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể đăng bán sản phẩm", "error");
        return;
      }
      notify("Đã đăng bán sản phẩm mới lên Storefront CellphoneS!");
      await onDataChanged(true);
    } catch {
      notify("Lỗi kết nối khi lưu sản phẩm mới — vui lòng thử lại!", "error");
    } finally {
      setSavingProd(false);
    }
  };

  const handleDeleteProduct = async (p: ProductRecord) => {
    if (deletingProdId) return;
    if (!window.confirm(`Bạn chắc chắn muốn xóa sản phẩm "${p.name}" khỏi kho?`)) {
      return;
    }
    setDeletingProdId(p.id);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(p.id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        notify(data.error || "Không thể xóa sản phẩm khỏi kho", "error");
        return;
      }
      notify("Đã xóa sản phẩm khỏi kho");
      await onDataChanged(true);
    } catch {
      notify("Lỗi kết nối khi xóa sản phẩm", "error");
    } finally {
      setDeletingProdId(null);
    }
  };

  const openEditProduct = (p: ProductRecord) => {
    const totalStock = p.variants.reduce((sum, v) => sum + (v.stockTotal ?? 0), 0);
    setEditForm({
      name: p.name,
      basePrice: p.basePrice,
      originalPrice: p.originalPrice,
      isFlashSale: p.isFlashSale,
      flashSalePrice: p.flashSalePrice || Math.max(50_000, Math.round((p.basePrice * 0.92) / 10_000) * 10_000),
      stockTotal: p.variants[0]?.stockTotal ?? totalStock,
      highlightsText: (p.highlights || []).join("\n"),
      specsJson: JSON.stringify(p.specs || {}, null, 2),
    });
    setEditingProduct(p);
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || savingEdit) return;
    let specs: Record<string, string>;
    try {
      const parsed = JSON.parse(editForm.specsJson);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("invalid");
      }
      specs = Object.fromEntries(
        Object.entries(parsed)
          .filter(([, v]) => v !== null && typeof v !== "object")
          .map(([k, v]) => [String(k).trim(), String(v ?? "").trim()])
          .filter(([k, v]) => k.length > 0 && v.length > 0)
      );
    } catch {
      notify("JSON Thông số kỹ thuật đang sai cú pháp", "error");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(editingProduct.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          basePrice: Number(editForm.basePrice),
          originalPrice: Number(editForm.originalPrice),
          isFlashSale: editForm.isFlashSale,
          flashSalePrice: editForm.isFlashSale ? Number(editForm.flashSalePrice) : null,
          stockTotal: Number(editForm.stockTotal),
          highlights: editForm.highlightsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          specs,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Không thể cập nhật sản phẩm", "error");
        return;
      }
      notify(`Đã cập nhật "${data.product?.name}" — đồng bộ tức thì lên Storefront & Giỏ hàng!`);
      setEditingProduct(null);
      await onDataChanged(true);
    } catch {
      notify("Lỗi kết nối khi lưu thay đổi sản phẩm", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 text-xs">
            <h2 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#d70018]" /> AI Auto-Catalog & SEO Copywriter
            </h2>
            <div className="p-3.5 rounded-xl bg-[#fbe6e8]/50 border border-[#f3b0b7] space-y-2.5">
              <label className="font-bold text-[#990011] block">
                Dán tên thiết bị công nghệ, ghi chú thô hoặc tải ảnh bảng thông số:
              </label>
              <textarea
                rows={2}
                value={rawCatalogInput}
                onChange={(e) => setRawCatalogInput(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white border border-zinc-300"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-zinc-300 font-bold text-zinc-700 flex items-center gap-1.5 cursor-pointer hover:border-[#d70018]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{catalogImg ? "Đã đính kèm ảnh" : "Tải ảnh thông số (tùy chọn)"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleSpecImageUpload}
                      className="hidden"
                    />
                  </label>
                  {catalogImg && (
                    <div className="flex items-center gap-2">
                      <img
                        src={catalogImg}
                        alt="Ảnh thông số đã đính kèm"
                        className="w-8 h-8 rounded object-cover border border-zinc-300 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setCatalogImg("")}
                        className="text-zinc-500 hover:text-[#d70018] font-bold cursor-pointer"
                      >
                        Xóa ảnh
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleAutoCatalog()}
                  disabled={autoFilling}
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-[#d70018] text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {autoFilling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#FFFDBC]" />}
                  <span>AI Tự điền Thông số & SEO</span>
                </button>
              </div>
              {catalogError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{catalogError}</span>
                </div>
              )}
            </div>

            <form onSubmit={handlePublishProduct} className="space-y-3">
              <input
                type="text"
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Tên sản phẩm chuẩn SEO *"
                className="w-full h-9 px-3 rounded-xl border border-zinc-300 font-bold"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={draft.brandSlug}
                  onChange={(e) => setDraft({ ...draft, brandSlug: e.target.value })}
                  className="h-9 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
                >
                  {(brands.length > 0 ? brands : FALLBACK_BRANDS).map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={draft.categorySlug}
                  onChange={(e) => setDraft({ ...draft, categorySlug: e.target.value })}
                  className="h-9 px-3 rounded-xl border border-zinc-300 bg-white font-semibold"
                >
                  {(categories.length > 0
                    ? categories
                    : [
                        { id: "1", slug: "dien-thoai", name: "Điện thoại" },
                        { id: "2", slug: "laptop", name: "Laptop" },
                        { id: "3", slug: "may-tinh-bang", name: "Máy tính bảng" },
                        { id: "4", slug: "am-thanh", name: "Âm thanh" },
                        { id: "5", slug: "dong-ho", name: "Đồng hồ" },
                        { id: "6", slug: "phu-kien", name: "Phụ kiện" },
                      ]
                  ).map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  value={draft.basePrice}
                  onChange={(e) => setDraft({ ...draft, basePrice: Number(e.target.value) })}
                  placeholder="Giá bán (VNĐ)"
                  className="h-9 px-3 rounded-xl border border-zinc-300"
                />
                <input
                  type="number"
                  value={draft.originalPrice}
                  onChange={(e) => setDraft({ ...draft, originalPrice: Number(e.target.value) })}
                  placeholder="Giá niêm yết (VNĐ)"
                  className="h-9 px-3 rounded-xl border border-zinc-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={draft.storage}
                  onChange={(e) => setDraft({ ...draft, storage: e.target.value })}
                  placeholder="Phiên bản / Dung lượng (VD: 256GB)"
                  className="h-9 px-3 rounded-xl border border-zinc-300"
                />
                <input
                  type="text"
                  value={draft.colorName}
                  onChange={(e) => setDraft({ ...draft, colorName: e.target.value })}
                  placeholder="Màu sắc (VD: Xám Titan)"
                  className="h-9 px-3 rounded-xl border border-zinc-300"
                />
              </div>
              <textarea
                rows={2}
                value={draft.shortDescription}
                onChange={(e) => setDraft({ ...draft, shortDescription: e.target.value })}
                placeholder="Mô tả ngắn bán hàng"
                className="w-full p-2.5 rounded-xl border border-zinc-300"
              />
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Bài viết SEO chi tiết"
                className="w-full p-2.5 rounded-xl border border-zinc-300"
              />
              <textarea
                rows={2}
                value={draft.highlightsText}
                onChange={(e) => setDraft({ ...draft, highlightsText: e.target.value })}
                placeholder="Điểm nổi bật (mỗi dòng 1 ý)"
                className="w-full p-2.5 rounded-xl border border-zinc-300"
              />
              <input
                type="text"
                value={draft.needTagsText}
                onChange={(e) => setDraft({ ...draft, needTagsText: e.target.value })}
                placeholder="Thẻ nhu cầu (cách nhau bằng dấu phẩy)"
                className="w-full h-9 px-3 rounded-xl border border-zinc-300"
              />
              <textarea
                rows={4}
                value={draft.specsJson}
                onChange={(e) => setDraft({ ...draft, specsJson: e.target.value })}
                placeholder="JSON Thông số kỹ thuật"
                className="w-full p-2.5 rounded-xl border border-zinc-300 font-mono text-[11px]"
              />
              <button
                type="submit"
                disabled={savingProd}
                className="w-full py-2.5 rounded-xl cps-cta-gradient text-white font-black text-xs uppercase cursor-pointer"
              >
                {savingProd ? "Đang lưu..." : "Đăng bán sản phẩm lên Storefront"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 bg-white rounded-2xl border border-zinc-200 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-zinc-900">
              Danh sách Sản phẩm trong kho ({products.length})
            </h2>
            <div className="max-h-[680px] overflow-y-auto divide-y divide-zinc-100">
              {products.map((p) => {
                const totalStock = p.variants.reduce((s, v) => s + (v.stockTotal ?? 0), 0);
                return (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={p.thumbnail}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 object-contain rounded bg-white border border-zinc-100 p-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/san-pham/${p.slug}`}
                          className="font-bold text-zinc-900 hover:text-[#d70018] truncate inline-flex items-center gap-1 max-w-full"
                        >
                          <span className="truncate">{p.name}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                        </Link>
                        <p className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-1.5">
                          <span>{p.categoryName}</span>
                          <span>•</span>
                          <strong className="text-[#c40016]">{formatVnd(p.basePrice)}</strong>
                          {p.isFlashSale && p.flashSalePrice && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              FS: {formatVnd(p.flashSalePrice)}
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              totalStock <= 5
                                ? "bg-red-100 text-red-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            Kho: {totalStock}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-1.5 text-zinc-500 hover:text-[#2570eb] cursor-pointer"
                        title="Sửa giá, tồn kho, Flash Sale, thông số"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingProdId === p.id}
                        onClick={() => void handleDeleteProduct(p)}
                        className="p-1.5 text-zinc-400 hover:text-[#d70018] disabled:opacity-40 cursor-pointer"
                        title="Xóa sản phẩm"
                      >
                        {deletingProdId === p.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#d70018]" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

      {editingProduct && (
        <div
          className="fixed inset-0 z-[1300] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-sm font-black text-zinc-900">
                Chỉnh sửa Sản phẩm (Đồng bộ Storefront tức thì)
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-7 h-7 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditProduct} className="space-y-3">
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Tên sản phẩm</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl border border-zinc-300 font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Giá bán (VNĐ)</label>
                  <input
                    type="number"
                    required
                    value={editForm.basePrice}
                    onChange={(e) => setEditForm({ ...editForm, basePrice: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-zinc-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Giá niêm yết (VNĐ)</label>
                  <input
                    type="number"
                    required
                    value={editForm.originalPrice}
                    onChange={(e) =>
                      setEditForm({ ...editForm, originalPrice: Number(e.target.value) })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-zinc-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">
                    Tồn kho phiên bản chính (tự chia đều chi nhánh)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={editForm.stockTotal}
                    onChange={(e) => setEditForm({ ...editForm, stockTotal: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-zinc-300"
                  />
                </div>
                <label className="flex items-center gap-2 h-9 px-3 rounded-xl border border-zinc-200 bg-[#f7f7f8] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isFlashSale}
                    onChange={(e) => setEditForm({ ...editForm, isFlashSale: e.target.checked })}
                    className="accent-[#d70018]"
                  />
                  <span>Bật Flash Sale</span>
                </label>
              </div>
              {editForm.isFlashSale && (
                <div>
                  <label className="font-bold text-[#d70018] block mb-1">
                    Giá Flash Sale (phải nhỏ hơn Giá bán thường)
                  </label>
                  <input
                    type="number"
                    value={editForm.flashSalePrice}
                    onChange={(e) =>
                      setEditForm({ ...editForm, flashSalePrice: Number(e.target.value) })
                    }
                    className="w-full h-9 px-3 rounded-xl border border-red-300"
                  />
                </div>
              )}
              <div>
                <label className="font-bold text-zinc-700 block mb-1">
                  Tính năng nổi bật (mỗi dòng 1 ý)
                </label>
                <textarea
                  rows={3}
                  value={editForm.highlightsText}
                  onChange={(e) => setEditForm({ ...editForm, highlightsText: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-zinc-300"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Thông số kỹ thuật (JSON)</label>
                <textarea
                  rows={4}
                  value={editForm.specsJson}
                  onChange={(e) => setEditForm({ ...editForm, specsJson: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-zinc-300 font-mono text-[11px]"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 h-9 rounded-xl border border-zinc-300 font-bold text-zinc-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 h-9 rounded-xl cps-cta-gradient text-white font-black cursor-pointer"
                >
                  {savingEdit ? "Đang lưu..." : "Lưu & Đồng bộ ngay"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
