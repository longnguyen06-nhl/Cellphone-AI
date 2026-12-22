import type { ProductRecord, SmemberTier } from "@/types";

export function formatVnd(amount: number): string {
  const safe = Math.max(0, Math.round(amount || 0));
  return `${safe.toLocaleString("vi-VN")}đ`;
}

export function getEffectiveProductPrice(
  product: Pick<ProductRecord, "basePrice" | "isFlashSale" | "flashSalePrice">
): number {
  if (product.isFlashSale && product.flashSalePrice && product.flashSalePrice > 0) {
    return Math.min(product.flashSalePrice, product.basePrice);
  }
  return product.basePrice;
}

export function getEffectiveVariantPrice(
  product: Pick<ProductRecord, "basePrice" | "isFlashSale" | "flashSalePrice">,
  variantPrice: number
): number {
  if (
    product.isFlashSale &&
    product.flashSalePrice &&
    product.flashSalePrice > 0 &&
    product.flashSalePrice < variantPrice
  ) {
    // Only apply product flashSalePrice when variant is at base price or below
    if (variantPrice <= product.basePrice) {
      return Math.min(product.flashSalePrice, variantPrice);
    }
  }
  return variantPrice;
}

export function calcDiscountPercent(price: number, originalPrice: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function getSmemberRate(tier?: SmemberTier): number {
  switch (tier) {
    case "S_VIP":
      return 0.03; // 3% tối đa 1.500.000đ
    case "S_MEM":
      return 0.015; // 1.5% tối đa 800.000đ
    case "S_NEW":
      return 0.01; // 1% tối đa 500.000đ
    default:
      return 0;
  }
}

export function getSmemberMaxDiscount(tier?: SmemberTier): number {
  switch (tier) {
    case "S_VIP":
      return 1_500_000;
    case "S_MEM":
      return 800_000;
    case "S_NEW":
      return 500_000;
    default:
      return 0;
  }
}

export function calcSmemberDiscount(
  price: number,
  tier: SmemberTier = "S_NEW",
  options?: { isStudent?: boolean; isBusiness?: boolean }
): number {
  const rate = getSmemberRate(tier);
  const baseDiscount = rate > 0 ? Math.min(Math.round(price * rate), getSmemberMaxDiscount(tier)) : 0;
  // Đặc quyền thật đồng bộ giữa /dang-nhap, ProductCard, /gio-hang và POST /api/orders
  const extraDiscount = options?.isBusiness
    ? Math.min(Math.round(price * 0.03), 1_000_000)
    : options?.isStudent
    ? Math.min(Math.round(price * 0.02), 700_000)
    : 0;
  return Math.min(price, baseDiscount + extraDiscount);
}

export function calcMonthlyInstallment(price: number, months = 9, downPaymentPercent = 20): number {
  const principal = price * (1 - downPaymentPercent / 100);
  return Math.round(principal / months);
}

export function getSmemberTierLabel(tier: SmemberTier): string {
  switch (tier) {
    case "S_VIP":
      return "S-VIP";
    case "S_MEM":
      return "S-Mem";
    case "S_NEW":
      return "S-New";
    default:
      return "S-Null";
  }
}

export function slugifyVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
