import type { ProductRecord, WarrantyPackageSelection } from "@/types";

export interface CarePackageDefinition extends WarrantyPackageSelection {
  featured?: boolean;
  detail: string;
  durationMonths: number;
}

export function buildCarePackagesForProduct(
  product: Pick<ProductRecord, "name" | "brandSlug" | "categoryName">,
  activePrice: number
): CarePackageDefinition[] {
  const shortName = product.name.split("|")[0].replace(/\s+\d+(?:GB|TB).*$/i, "").trim();
  const isApple = product.brandSlug === "apple";
  const isHighValue = activePrice >= 15_000_000;
  const round10k = (n: number) => Math.max(90_000, Math.round(n / 10_000) * 10_000);

  if (activePrice < 3_000_000) {
    return [
      {
        id: "vip-1d1-12m",
        title: "1 đổi 1 VIP 12 tháng: Đổi mới tương đương",
        price: round10k(activePrice * 0.12),
        featured: true,
        durationMonths: 12,
        detail: "Lỗi phần cứng đổi mới ngay trong 12 tháng không cần chờ bảo hành hãng.",
      },
      {
        id: "care-ext-24m",
        title: "Bảo hành mở rộng 24 tháng chính hãng",
        price: round10k(activePrice * 0.16),
        durationMonths: 24,
        detail: "Gia hạn thêm 12 tháng bảo hành toàn diện tại hệ thống CellphoneS & CareS.",
      },
    ];
  }

  return [
    {
      id: "s-buyback-24m",
      title: `S-BuyBack Gói cam kết giá thu ${shortName.slice(0, 18)} 24 tháng`,
      price: isHighValue ? round10k(activePrice * 0.065) : round10k(activePrice * 0.075),
      featured: true,
      durationMonths: 24,
      detail: "Cam kết thu lại lên đến 70% giá máy khi lên đời trong 24 tháng tại CellphoneS.",
    },
    {
      id: "s-buyback-15m",
      title: `S-BuyBack Gói cam kết giá thu ${shortName.slice(0, 18)} 15 tháng`,
      price: isHighValue ? round10k(activePrice * 0.044) : round10k(activePrice * 0.055),
      featured: true,
      durationMonths: 15,
      detail: "Cam kết giá thu cũ ưu đãi khi đổi máy mới trong vòng 15 tháng.",
    },
    {
      id: "drop-12m",
      title: "Rơi vỡ rớt nước 12 tháng: Đổi mới tương đương",
      price: round10k(activePrice * 0.08),
      durationMonths: 12,
      detail: "Hỗ trợ sửa chữa miễn phí hoặc đổi máy tương đương khi rơi vỡ, vào nước 12 tháng.",
    },
    {
      id: "brand-care-plus",
      title: isApple
        ? `Dịch vụ bảo hành AppleCare+ cho ${product.categoryName}`
        : `Gói bảo hành mở rộng S-Care+ 24 tháng`,
      price: isApple ? round10k(activePrice * 0.148) : round10k(activePrice * 0.095),
      durationMonths: 24,
      detail: isApple
        ? "Bảo hành chính hãng toàn cầu AppleCare+ tại trung tâm ủy quyền CareS.vn."
        : "Bảo hành toàn diện 24 tháng, miễn phí kiểm tra và vệ sinh thiết bị định kỳ.",
    },
    {
      id: "drop-24m",
      title: "Rơi vỡ rớt nước 24 tháng: Đổi mới tương đương khi có lỗi",
      price: round10k(activePrice * 0.18),
      durationMonths: 24,
      detail: "Bảo vệ toàn diện trước mọi tai nạn rơi vỡ, ngấm nước trong suốt 24 tháng.",
    },
    {
      id: "vip-1d1-6m",
      title: "1 đổi 1 VIP 6 tháng: Đổi mới tương đương",
      price: round10k(activePrice * 0.04),
      durationMonths: 12,
      detail: "Đổi ngay máy mới tương đương nếu phát sinh lỗi nhà sản xuất trong 6 tháng đầu.",
    },
  ];
}

export function findCarePackageForProduct(
  product: Pick<ProductRecord, "name" | "brandSlug" | "categoryName">,
  activePrice: number,
  packageId?: string | null
): CarePackageDefinition | null {
  if (!packageId || !packageId.trim()) return null;
  const pkgs = buildCarePackagesForProduct(product, activePrice);
  return pkgs.find((p) => p.id === packageId.trim()) || null;
}
