import crypto from "crypto";

export const ALLOWED_AGENT_ACTIONS = new Set([
  "NONE",
  "ADD_TO_CART",
  "COMPARE",
  "APPLY_VOUCHER",
  "OPEN_TRADE_IN",
  "TRACK_ORDER",
  "OPEN_WARRANTY",
]);

export function shortHash(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex").slice(0, 12);
}

export function maskPersonName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return "Khách hàng";
  return `${parts[0]} *** ${parts[parts.length - 1]}`;
}

export function formatOrderStatusVi(status: string): string {
  switch (status) {
    case "PENDING":
      return "Chờ xác nhận";
    case "CONFIRMED":
      return "Đã xác nhận — đang đóng gói";
    case "SHIPPING":
      return "Đang giao nhanh 2H";
    case "DELIVERED":
      return "Đã giao thành công";
    case "CANCELLED":
      return "Đã hủy";
    default:
      return status;
  }
}

export function formatPaymentStatusVi(status: string): string {
  switch (status) {
    case "PAID":
      return "Đã thanh toán";
    case "PENDING":
      return "Chờ thanh toán";
    case "FAILED":
      return "Thanh toán chưa hoàn tất";
    default:
      return status;
  }
}
