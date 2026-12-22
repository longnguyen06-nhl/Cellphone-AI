export type UserRole = "CUSTOMER" | "ADMIN";
export type SmemberTier = "S_NULL" | "S_NEW" | "S_MEM" | "S_VIP";
export type PaymentMethod = "COD" | "VNPAY_QR" | "MOMO_QR" | "INSTALLMENT";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED";
export type OrderStatus = "PENDING" | "CONFIRMED" | "SHIPPING" | "DELIVERED" | "CANCELLED";
export type SentimentLabel = "POSITIVE" | "NEUTRAL" | "NEGATIVE";
export type WarrantyStatus = "ACTIVE" | "EXPIRED" | "IN_REPAIR";
export type PersonaKey = "gaming" | "camera" | "battery" | "office" | "student";

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  icon: string;
  sortOrder: number;
}

export interface BrandRecord {
  id: string;
  slug: string;
  name: string;
}

export interface CompatibilityProfile {
  ecosystem: "apple" | "samsung" | "android" | "windows" | "universal";
  port: "usb-c" | "lightning" | "magsafe" | "bluetooth" | "none";
  maxWattage?: number;
  magSafe?: boolean;
  deviceClass: "phone" | "laptop" | "tablet" | "audio" | "watch" | "accessory";
  accessoryFor?: ("phone" | "laptop" | "tablet" | "watch" | "apple" | "samsung" | "android")[];
}

export interface ProductVariantRecord {
  id: string;
  productId: string;
  sku: string;
  storage: string;
  colorName: string;
  colorHex: string;
  imageUrl: string;
  price: number;
  originalPrice: number;
  stockTotal: number;
  branchStock: Record<string, number>; // branchId -> qty
}

export interface ProductRecord {
  id: string;
  slug: string;
  name: string;
  brandId: string;
  brandSlug: string;
  brandName: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  shortDescription: string;
  description: string;
  thumbnail: string;
  gallery: string[];
  videoId?: string;
  specs: Record<string, string>;
  highlights: string[];
  needTags: string[];
  basePrice: number;
  originalPrice: number;
  isFlashSale: boolean;
  flashSalePrice?: number;
  flashSaleQuota: number;
  flashSaleSold: number;
  isFeatured: boolean;
  ratingAvg: number;
  ratingCount: number;
  compatibilityProfile: CompatibilityProfile;
  variants: ProductVariantRecord[];
  createdAt: string;
}

export interface BranchRecord {
  id: string;
  code: string;
  name: string;
  city: "Hà Nội" | "Hồ Chí Minh" | "Đà Nẵng";
  district: string;
  address: string;
  phone: string;
}

export interface VoucherRecord {
  id: string;
  code: string;
  title: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount: number;
  active: boolean;
  expiresAt?: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  phone?: string;
  dob?: string;
  isStudent?: boolean;
  isBusiness?: boolean;
  passwordHash: string;
  role: UserRole;
  smemberTier: SmemberTier;
  smemberPoints: number;
  totalSpent: number;
  createdAt: string;
}

export type PublicUser = Omit<UserRecord, "passwordHash">;

export interface WarrantyPackageSelection {
  id: string;
  title: string;
  price: number;
}

export interface CompanyInvoiceInfo {
  companyName: string;
  taxId: string;
  companyAddress?: string;
}

export interface OrderItemRecord {
  id: string;
  productId: string;
  variantId?: string;
  productName: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  imei?: string;
  warrantyPackage?: WarrantyPackageSelection;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  userId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  branchId?: string;
  deductedBranchId?: string;
  deliveryMethod: "DELIVERY_2H" | "PICKUP";
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotal: number;
  warrantyTotal?: number;
  bundleDiscount?: number;
  smemberDiscount: number;
  voucherDiscount: number;
  tradeInCredit: number;
  totalAmount: number;
  voucherCode?: string;
  orderNote?: string;
  companyInvoice?: CompanyInvoiceInfo;
  activatedImeis?: string[];
  items: OrderItemRecord[];
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  userId?: string;
  authorName: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  aiSentiment?: SentimentLabel;
  aiSpamScore?: number;
  aiFlagged: boolean;
  aiFlagReason?: string;
  aspectScores?: {
    pin: number;
    camera: number;
    hieuNang: number;
    manHinh: number;
  };
  createdAt: string;
}

export interface TradeInEstimateRecord {
  id: string;
  userId?: string;
  deviceName: string;
  storage: string;
  batteryHealth: number;
  conditionInput: string;
  aiGrade: string;
  aiDamageReport: {
    screen: string;
    frame: string;
    camera: string;
    screenSeverity?: "good" | "minor" | "damaged";
    frameSeverity?: "good" | "minor" | "damaged";
    cameraSeverity?: "good" | "minor" | "damaged";
    overallConfidence: number;
    upgradePitch?: string;
    notes: string[];
  };
  pricingBreakdown?: {
    baseMarketPrice: number;
    storageMultiplier: number;
    batteryPenaltyPct: number;
    conditionPenaltyPct: number;
  };
  estimatedValue: number;
  bonusSubsidy: number;
  targetProductId?: string;
  redeemedOrderId?: string;
  aiMode: "gemini-vision" | "gemini-text" | "hybrid-fallback";
  createdAt: string;
}

export interface WarrantyRecord {
  id: string;
  imei: string;
  serialNumber?: string;
  orderCode?: string;
  productName: string;
  variantLabel: string;
  customerName: string;
  customerPhone: string;
  purchaseDate: string;
  warrantyExpiry: string;
  status: WarrantyStatus;
  repairHistory: {
    date: string;
    center: string;
    issue: string;
    resolution: string;
  }[];
}

export interface CartItem {
  productId: string;
  slug: string;
  variantId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  imageUrl: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  warrantyPackage?: WarrantyPackageSelection;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  phone?: string;
  createdAt: string;
}

export interface FitScoreBreakdown {
  persona: PersonaKey;
  label: string;
  score: number;
  verdict: string;
  reasons: string[];
  applicable?: boolean;
}

export interface ReviewIntelligenceResult {
  productId: string;
  totalReviews: number;
  trustedReviews: number;
  trustedRatingAvg?: number | null;
  flaggedSpamCount: number;
  overallSentiment: SentimentLabel;
  summary: string;
  pros: string[];
  cons: string[];
  bestFor: string;
  aspects: {
    pin: number;
    camera: number;
    hieuNang: number;
    manHinh: number;
  };
  aspectBreakdown?: {
    key: string;
    label: string;
    score: number;
  }[];
  flaggedReviews: {
    id: string;
    authorName: string;
    rating: number;
    comment: string;
    spamScore: number;
    reason: string;
  }[];
  aiMode: "gemini-live" | "hybrid-fallback";
}
