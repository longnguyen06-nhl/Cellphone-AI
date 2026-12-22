import React from "react";
import type { OrderStatus } from "@/types";

export type AdminTab = "bi" | "forecast" | "catalog" | "moderation" | "orders" | "payments";
export type ForecastFilter = "ALL" | "RESTOCK_URGENT" | "WATCH" | "OVERSTOCK" | "HEALTHY";

export type NotifyFn = (msg: string, type?: "success" | "error" | "info") => void;

export interface PaymentGatewayConfigCard {
  id: "vietqr_sepay" | "payos" | "vnpay" | "momo";
  name: string;
  configured: boolean;
  mode: "live" | "sandbox" | "demo";
  summary: string;
  requiredEnv: { key: string; set: boolean; hint: string }[];
  webhookPath: string;
  returnPath?: string;
  webhookUrl: string;
  returnUrl?: string;
}

export interface PaymentConfigResponse {
  ok: boolean;
  origin: string;
  anyLiveGateway: boolean;
  activeCount: number;
  totalCount: number;
  gateways: PaymentGatewayConfigCard[];
}

export const PIE_COLORS = ["#d70018", "#2570eb", "#10b981", "#f59e0b", "#8b5cf6", "#64748b"];

export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"],
  SHIPPING: ["SHIPPING", "DELIVERED", "CANCELLED"],
  DELIVERED: ["DELIVERED"],
  CANCELLED: ["CANCELLED"],
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  SHIPPING: "Đang giao hàng",
  DELIVERED: "Đã giao thành công",
  CANCELLED: "Đã hủy",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  COD: "Tiền mặt (COD)",
  VNPAY_QR: "Chuyển khoản / VNPAY",
  MOMO_QR: "Ví MoMo QR",
  INSTALLMENT: "Trả góp 0%",
};

export const FALLBACK_BRANDS = [
  { id: "1", slug: "apple", name: "Apple" },
  { id: "2", slug: "samsung", name: "Samsung" },
  { id: "3", slug: "xiaomi", name: "Xiaomi" },
  { id: "4", slug: "oppo", name: "OPPO" },
  { id: "5", slug: "asus", name: "ASUS" },
  { id: "15", slug: "dell", name: "Dell" },
  { id: "6", slug: "lenovo", name: "Lenovo" },
  { id: "7", slug: "sony", name: "Sony" },
  { id: "8", slug: "anker", name: "Anker" },
  { id: "16", slug: "cuktech", name: "Cuktech" },
  { id: "17", slug: "mophie", name: "Mophie" },
  { id: "9", slug: "garmin", name: "Garmin" },
  { id: "18", slug: "huawei", name: "Huawei" },
  { id: "19", slug: "amazfit", name: "Amazfit" },
  { id: "10", slug: "jbl", name: "JBL" },
  { id: "11", slug: "belkin", name: "Belkin" },
  { id: "12", slug: "logitech", name: "Logitech" },
  { id: "13", slug: "sigma", name: "Sigma" },
  { id: "14", slug: "halio", name: "Halio" },
];

export const ORDERS_PER_PAGE = 20;

export const BI_PRESETS = [
  "Phân tích xu hướng doanh thu 6 tháng gần nhất và dự báo tháng tới",
  "Cơ cấu tỷ trọng doanh thu theo từng danh mục sản phẩm",
  "Top sản phẩm mang lại doanh thu cao nhất toàn hệ thống",
  "So sánh doanh thu giữa các chi nhánh Hà Nội, TP.HCM và Đà Nẵng",
  "Kiểm tra các mã SKU sắp hết hàng cần nhập gấp",
];

export interface BiChartDataPoint {
  name: string;
  fullName?: string;
  value: number;
  orders?: number;
  units?: number;
}

export interface BiResult {
  offTopic?: boolean;
  answer: string;
  keyMetrics: { label: string; value: string }[];
  recommendations: string[];
  chart: {
    type: "bar" | "line" | "pie";
    title: string;
    unit?: string;
    seriesLabel?: string;
    data: BiChartDataPoint[];
  } | null;
  aiMode: string;
}

export interface ForecastAlertRow {
  productId: string;
  name: string;
  categoryName: string;
  basePrice?: number;
  stockTotal: number;
  sold30d: number;
  projected30dDemand: number;
  daysOfCover: number;
  status: "RESTOCK_URGENT" | "WATCH" | "OVERSTOCK" | "HEALTHY";
  recommendedRestock: number;
}

export interface ForecastResult {
  history: { month: string; revenue: number; orders: number; isPartial?: boolean }[];
  forecastNextMonth: {
    month: string;
    monthIso?: string;
    revenue: number;
    orders: number;
    growthPercent: number;
  };
  summaryCounts?: {
    urgent: number;
    watch: number;
    overstock: number;
    healthy: number;
  };
  inventoryAlerts: ForecastAlertRow[];
  narrative: {
    executiveSummary: string;
    restockStrategy: string[];
    clearanceStrategy: string[];
  };
  aiMode: string;
}

export interface ModerationReviewItem {
  id: string;
  productName: string;
  authorName: string;
  rating: number;
  comment: string;
  isVerifiedPurchase?: boolean;
  aiSpamScore?: number;
  aiFlagReason?: string;
  aiFlagged: boolean;
  moderationCategory?: "SPAM" | "CSKH_LOW_RATING";
}

export interface ModerationCampaign {
  code: string;
  title: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount: number;
  targetProduct: string;
  marketingCopy: string;
}

export interface ModerationResult {
  totalReviews: number;
  flaggedCount: number;
  spamCount?: number;
  lowRatingCount?: number;
  flaggedReviews: ModerationReviewItem[];
  spamReviews?: ModerationReviewItem[];
  lowRatingReviews?: ModerationReviewItem[];
  cskhHandledIds?: string[];
  campaigns: ModerationCampaign[];
  aiMode: string;
}

export function formatMonthLabel(monthIso: string): string {
  const m = monthIso.match(/^(\d{4})-(\d{2})$/);
  return m ? `${m[2]}/${m[1]}` : monthIso;
}

export function renderMarkdownLite(text: string): React.ReactNode {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return React.createElement(
      "p",
      { key: i, className: i > 0 ? "mt-1.5" : "" },
      parts.map((part, j) =>
        part.startsWith("**") && part.endsWith("**")
          ? React.createElement("strong", { key: j, className: "font-bold text-zinc-900" }, part.slice(2, -2))
          : React.createElement(React.Fragment, { key: j }, part)
      )
    );
  });
}
