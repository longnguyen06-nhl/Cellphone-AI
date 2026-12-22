"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bot,
  CreditCard,
  Database,
  Package,
  PlusCircle,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type {
  BrandRecord,
  CategoryRecord,
  OrderRecord,
  ProductRecord,
  VoucherRecord,
} from "@/types";
import { formatVnd } from "@/lib/format";
import type {
  AdminTab,
  BiResult,
  ForecastResult,
  ModerationResult,
  PaymentConfigResponse,
} from "@/components/admin/types";
import { AdminBiTab } from "@/components/admin/AdminBiTab";
import { AdminForecastTab } from "@/components/admin/AdminForecastTab";
import { AdminCatalogTab } from "@/components/admin/AdminCatalogTab";
import { AdminModerationTab } from "@/components/admin/AdminModerationTab";
import { AdminOrdersTab } from "@/components/admin/AdminOrdersTab";
import { AdminPaymentTab } from "@/components/admin/AdminPaymentTab";

export default function AdminPage() {
  const { user, switchDemoUser, notify } = useApp();
  const [tab, setTab] = useState<AdminTab>("bi");
  const [health, setHealth] = useState<{ dataMode: string; aiMode: string; geminiModel: string } | null>(null);

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [allVouchers, setAllVouchers] = useState<VoucherRecord[]>([]);
  const [publishedCodes, setPublishedCodes] = useState<string[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);

  // Cached AI tab results so switching tabs is instant, invalidated automatically on data mutations
  const [biResult, setBiResult] = useState<BiResult | null>(null);
  const [forecastData, setForecastData] = useState<ForecastResult | null>(null);
  const [modData, setModData] = useState<ModerationResult | null>(null);

  const loadPaymentConfig = async () => {
    setPaymentLoading(true);
    try {
      const res = await fetch("/api/payment/config", { cache: "no-store" });
      if (res.ok) setPaymentConfig(await res.json());
    } catch {
      // ignore transient error
    } finally {
      setPaymentLoading(false);
    }
  };

  const loadCoreData = async () => {
    try {
      const [hRes, pRes, oRes, vRes, payRes] = await Promise.all([
        fetch("/api/health", { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/vouchers?all=true", { cache: "no-store" }),
        fetch("/api/payment/config", { cache: "no-store" }),
      ]);
      if (hRes.ok) setHealth(await hRes.json());
      if (pRes.ok) {
        const pData = await pRes.json();
        setProducts(pData.products || []);
        setBrands(pData.brands || []);
        setCategories(pData.categories || []);
      }
      if (oRes.ok) setOrders((await oRes.json()).orders || []);
      if (vRes.ok) {
        const vData = await vRes.json();
        const vList = (vData.vouchers || []) as VoucherRecord[];
        setAllVouchers(vList);
        setPublishedCodes(vList.map((v) => v.code.toUpperCase()));
      }
      if (payRes.ok) setPaymentConfig(await payRes.json());
    } catch {
      notify("Không thể tải dữ liệu quản trị — vui lòng thử tải lại trang", "error");
    }
  };

  const handleDataChanged = async (invalidateAnalytics = false) => {
    if (invalidateAnalytics) {
      setBiResult(null);
      setForecastData(null);
    }
    await loadCoreData();
  };

  useEffect(() => {
    if (user?.role === "ADMIN") {
      void loadCoreData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const validOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== "CANCELLED" && o.paymentStatus !== "FAILED"),
    [orders]
  );
  const totalRevenue = useMemo(
    () => validOrders.reduce((s, o) => s + o.totalAmount, 0),
    [validOrders]
  );

  if (user?.role !== "ADMIN") {
    return (
      <div className="cps-container py-12 max-w-lg">
        <div className="bg-white rounded-2xl border border-zinc-200 cps-card-shadow p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#fbe6e8] text-[#d70018] flex items-center justify-center mx-auto">
            <BarChart3 className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-black text-zinc-900">Khu vực Quản trị & 4 Công cụ AI BI</h1>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Bạn cần đăng nhập quyền <strong>Quản trị viên (ADMIN)</strong> để sử dụng AI BI Analyst, AI Auto-Catalog SEO, AI Dự báo tồn kho và AI Kiểm duyệt Review.
          </p>
          <button
            type="button"
            onClick={() => void switchDemoUser("admin")}
            className="w-full py-3 rounded-xl cps-cta-gradient text-white text-sm font-black cursor-pointer"
          >
            Chuyển nhanh sang tài khoản Quản trị viên (Demo Admin)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cps-container py-5 pb-24 space-y-5">
      {/* Top Admin Header & System Status */}
      <div className="rounded-2xl bg-gradient-to-r from-[#071011] via-zinc-900 to-[#76000d] text-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#d70018] text-[#FFFDBC] text-[10.5px] font-bold mb-1.5">
            <Sparkles className="w-3 h-3" /> CELLPHONES ADMIN AI COMMAND CENTER
          </span>
          <h1 className="text-xl font-black">Trung Tâm Quản Trị & 4 Công Cụ AI Doanh Nghiệp</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="px-3 py-1.5 rounded-xl bg-white/10 flex items-center gap-1.5 font-semibold">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            DB: {health?.dataMode === "postgresql" ? "PostgreSQL Cloud" : "Local Seed Store"}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-white/10 flex items-center gap-1.5 font-semibold">
            <Bot className="w-3.5 h-3.5 text-[#FFFDBC]" />
            AI: {health?.aiMode === "gemini-live" ? `Gemini Live (${health.geminiModel})` : "Hybrid Engine"}
          </span>
          <button
            type="button"
            onClick={() => setTab("payments")}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 flex items-center gap-1.5 font-semibold cursor-pointer transition"
          >
            <CreditCard className="w-3.5 h-3.5 text-sky-300" />
            Thanh toán:{" "}
            {paymentConfig
              ? paymentConfig.activeCount > 0
                ? `${paymentConfig.activeCount}/${paymentConfig.totalCount} Cổng Live`
                : "Sẵn sàng cắm Key (4 cổng)"
              : "Đang tải..."}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-semibold">Tổng doanh thu thuần</div>
          <div className="text-lg sm:text-xl font-black text-[#c40016] mt-1">{formatVnd(totalRevenue)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-semibold">Đơn hàng hợp lệ</div>
          <div className="text-lg sm:text-xl font-black text-zinc-900 mt-1">
            {validOrders.length} đơn
            {orders.length > validOrders.length && (
              <span className="text-[11px] font-semibold text-zinc-400 ml-1">
                ({orders.length - validOrders.length} hủy)
              </span>
            )}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-semibold">Sản phẩm đang bán</div>
          <div className="text-lg sm:text-xl font-black text-[#2570eb] mt-1">{products.length} SKU</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-semibold">Công cụ AI tích hợp</div>
          <div className="text-lg sm:text-xl font-black text-emerald-600 mt-1">10 / 10 Hoạt động</div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3">
        {(
          [
            { id: "bi", label: "7. AI BI Analyst (Chat & Biểu đồ)", icon: BarChart3 },
            { id: "forecast", label: "9. AI Dự báo Nhu cầu & Tồn kho", icon: TrendingUp },
            { id: "catalog", label: "8. AI Auto-Catalog & Sản phẩm", icon: PlusCircle },
            { id: "moderation", label: "10. AI Kiểm duyệt Review & Promo", icon: ShieldAlert },
            { id: "orders", label: "Quản lý Đơn hàng", icon: Package },
            { id: "payments", label: "Cổng Thanh toán (4-in-1)", icon: CreditCard },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                tab === t.id
                  ? "bg-[#d70018] text-white shadow-sm"
                  : "bg-[#f2f2f3] text-zinc-700 hover:bg-zinc-200"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "bi" && (
        <AdminBiTab biResult={biResult} setBiResult={setBiResult} notify={notify} />
      )}
      {tab === "forecast" && (
        <AdminForecastTab forecastData={forecastData} setForecastData={setForecastData} />
      )}
      {tab === "catalog" && (
        <AdminCatalogTab
          products={products}
          brands={brands}
          categories={categories}
          onDataChanged={handleDataChanged}
          notify={notify}
        />
      )}
      {tab === "moderation" && (
        <AdminModerationTab
          modData={modData}
          setModData={setModData}
          allVouchers={allVouchers}
          publishedCodes={publishedCodes}
          setPublishedCodes={setPublishedCodes}
          onDataChanged={handleDataChanged}
          notify={notify}
        />
      )}
      {tab === "orders" && (
        <AdminOrdersTab orders={orders} onDataChanged={handleDataChanged} notify={notify} />
      )}
      {tab === "payments" && (
        <AdminPaymentTab
          paymentConfig={paymentConfig}
          paymentLoading={paymentLoading}
          loadPaymentConfig={loadPaymentConfig}
          orders={orders}
          onDataChanged={handleDataChanged}
          notify={notify}
        />
      )}
    </div>
  );
}
