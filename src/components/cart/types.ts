import type { PaymentMethod } from "@/types";
import { CPS_MEDIA } from "@/data/cellphones-media";

export interface PaymentOptionItem {
  id: PaymentMethod;
  title: string;
  subtitle: string;
  promoBadge?: string;
  logo?: string;
  secondaryLogo?: string;
  icon?: "cod" | "installment";
}

export type CheckoutStep = "cart" | "info" | "payment";

export interface GatewaySession {
  orderCode: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  vnpayConfigured: boolean;
  vnpayUrl: string | null;
  payosConfigured?: boolean;
  payos?: {
    checkoutUrl: string;
    qrCode: string;
    paymentLinkId: string;
    payosOrderCode: number;
    amount: number;
  } | null;
  payosError?: string;
  momoConfigured?: boolean;
  momo?: {
    payUrl: string;
    deeplink?: string;
    qrCodeUrl?: string;
    requestId: string;
    momoOrderId: string;
  } | null;
  momoError?: string;
  demoConfirmEnabled?: boolean;
  vietQr: {
    bankId: string;
    accountNo: string;
    accountName: string;
    amount: number;
    orderCode: string;
    qrImageUrl: string;
    isCustomAccount: boolean;
  };
}

export interface GatewayConfigItem {
  id: "vietqr_sepay" | "payos" | "vnpay" | "momo";
  name: string;
  configured: boolean;
  mode: "live" | "sandbox" | "demo";
}

export function formatPaymentErrorMessage(code: string): string {
  const c = code.trim().toUpperCase();
  if (c === "PAYOS_CANCELLED") {
    return "Bạn đã hủy phiên thanh toán trên PayOS. Đơn hàng vẫn được lưu để thanh toán lại.";
  }
  if (c === "INVALID_SIGNATURE") {
    return "Chữ ký xác thực từ cổng thanh toán không hợp lệ — giao dịch bị từ chối để bảo vệ an toàn.";
  }
  if (c === "AMOUNT_MISMATCH") {
    return "Số tiền phản hồi từ cổng thanh toán không khớp tổng đơn hàng.";
  }
  if (c === "ORDER_NOT_FOUND") {
    return "Không tìm thấy đơn hàng tương ứng với mã giao dịch thanh toán.";
  }
  if (c === "24") {
    return "Bạn đã hủy giao dịch thanh toán trên cổng VNPAY.";
  }
  if (c === "MOMO_1006") {
    return "Bạn đã hủy xác nhận thanh toán trên Ví MoMo.";
  }
  return `Giao dịch thanh toán trực tuyến chưa hoàn tất (Mã: ${code}).`;
}

export const VNPAY_LOGO = CPS_MEDIA.paymentLogos.find((p) => p.name === "VNPay")?.src || "";
export const MOMO_LOGO = CPS_MEDIA.paymentLogos.find((p) => p.name === "MoMo")?.src || "";
export const ONEPAY_LOGO = CPS_MEDIA.paymentLogos.find((p) => p.name === "OnePay")?.src || "";
export const KREDIVO_LOGO = CPS_MEDIA.paymentLogos.find((p) => p.name === "Kredivo")?.src || "";
export const ZALOPAY_LOGO = CPS_MEDIA.paymentLogos.find((p) => p.name === "ZaloPay")?.src || "";

export const CITIES: ("Hà Nội" | "Hồ Chí Minh" | "Đà Nẵng")[] = ["Hà Nội", "Hồ Chí Minh", "Đà Nẵng"];
