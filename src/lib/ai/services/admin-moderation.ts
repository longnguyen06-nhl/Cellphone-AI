import {
  getAllReviews,
  getAllVouchers,
  getCskhHandledIds,
  getOrders,
  getProducts,
} from "@/lib/data-store";
import { formatVnd } from "@/lib/format";
import { computeDemandForecast, stripVietnamese } from "@/lib/ai/algorithms";
import { getAiCache, setAiCache } from "@/lib/ai/cache";
import { generateGeminiJson } from "@/lib/ai/gemini";
import { shortHash } from "./helpers";

/**
 * AI SUITE #10: Admin AI Review Moderation & Smart Pricing / Promo Generator
 */
export async function runAdminModerationAndPromo() {
  const [reviews, products, orders, existingVouchers] = await Promise.all([
    getAllReviews(),
    getProducts(),
    getOrders(),
    getAllVouchers(),
  ]);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const existingCodes = new Set(existingVouchers.map((v) => v.code.toUpperCase()));

  // Ẩn URL lừa đảo / số Zalo / SĐT bên ngoài khỏi bản xem trước spam để chống phishing
  const redactSpamPreview = (text: string) =>
    text
      .replace(/https?:\/\/\S+|(?:zalo\.me|t\.me|bit\.ly|tinyurl\.com|facebook\.com|fb\.com)\S*/gi, "[liên kết đã ẩn]")
      .replace(/\b[a-z0-9-]+\.(?:vip|xyz|shop|click|top|site|online|win|club|vn|com|net)\b/gi, "[tên miền đã ẩn]")
      .replace(/\b0\d{8,10}\b/g, "[SĐT đã ẩn]");

  // Tách bạch 100% Spam vi phạm cần gỡ vs Đánh giá 1–2★ của khách thật cần CSKH!
  const spamReviews = reviews
    .filter((r) => r.aiFlagged)
    .sort((a, b) => (b.aiSpamScore ?? 0) - (a.aiSpamScore ?? 0))
    .map((r) => ({
      ...r,
      comment: redactSpamPreview(r.comment),
      moderationCategory: "SPAM" as const,
      productName: productMap.get(r.productId)?.name || r.productId,
    }));

  const lowRatingReviews = reviews
    .filter((r) => !r.aiFlagged && r.rating <= 2)
    .map((r) => ({
      ...r,
      moderationCategory: "CSKH_LOW_RATING" as const,
      productName: productMap.get(r.productId)?.name || r.productId,
    }));

  // Chọn đúng sản phẩm TỒN CAO / bán chậm (daysOfCover GIẢM DẦN, loại bỏ RESTOCK_URGENT!)
  const forecast = computeDemandForecast(orders, products);
  const nonUrgent = forecast.inventoryAlerts.filter((a) => a.status !== "RESTOCK_URGENT");
  const overstockFirst = [
    ...nonUrgent.filter((a) => a.status === "OVERSTOCK"),
    ...nonUrgent.filter((a) => a.status !== "OVERSTOCK").sort((a, b) => b.daysOfCover - a.daysOfCover),
  ];
  const promoCandidates = overstockFirst.slice(0, 4);

  interface PromoCampaign {
    code: string;
    title: string;
    discountType: "PERCENT" | "FIXED";
    discountValue: number;
    maxDiscount?: number;
    minOrderAmount: number;
    targetProduct: string;
    marketingCopy: string;
  }

  interface PromoJson {
    campaigns: PromoCampaign[];
  }

  const promoCacheSig = shortHash(
    `${Array.from(existingCodes).sort().join(",")}:${promoCandidates.map((p) => `${p.productId}:${p.stockTotal}`).join("|")}`
  );
  const promoCacheKey = `admin-promo:v2:${promoCacheSig}`;
  const cachedPromo = await getAiCache<{ campaigns: PromoCampaign[]; aiMode: "gemini-live" }>(promoCacheKey);
  if (cachedPromo) {
    return {
      totalReviews: reviews.length,
      flaggedCount: spamReviews.length,
      spamCount: spamReviews.length,
      lowRatingCount: lowRatingReviews.length,
      flaggedReviews: spamReviews,
      spamReviews,
      lowRatingReviews,
      cskhHandledIds: getCskhHandledIds(),
      campaigns: cachedPromo.campaigns,
      aiMode: cachedPromo.aiMode,
    };
  }

  const aiRes = await generateGeminiJson<PromoJson>({
    systemPrompt: `Bạn là Giám đốc Tăng trưởng & Khuyến mãi của CellphoneS Việt Nam.
Dựa trên danh sách sản phẩm tồn cao / cần kích cầu bên dưới, hãy đề xuất 3 chiến dịch Voucher hấp dẫn giúp tăng tỷ lệ chốt đơn mà vẫn bảo toàn biên lợi nhuận.
QUY TẮC BẮT BUỘC:
1. "code": chữ in hoa + số không dấu (6–14 ký tự), KHÔNG TRÙNG các mã đang mở: ${Array.from(existingCodes).join(", ")}.
2. Nếu "discountType" là "PERCENT": discountValue từ 5 đến 30 (số nguyên) và BẮT BUỘC có "maxDiscount" (từ 100000 đến 2000000).
3. Nếu "discountType" là "FIXED": discountValue từ 100000 đến 2000000 (số nguyên), KHÔNG đặt maxDiscount, và minOrderAmount <= giá sản phẩm mục tiêu để khách áp được ngay.
4. "title" (35–70 ký tự, không dùng từ nội bộ như "tồn kho"), "marketingCopy" (90–150 ký tự) PHẢI chứa mã voucher in hoa, con số tiết kiệm, quyền lợi CellphoneS (Smember / Góp 0% / Giao 2H) và CTA chốt đơn!
Trả về JSON:
{
  "campaigns": [
    {
      "code": "DEALHOT500",
      "title": "...",
      "discountType": "FIXED",
      "discountValue": 500000,
      "minOrderAmount": 5000000,
      "targetProduct": "...",
      "marketingCopy": "..."
    }
  ]
}`,
    userPrompt: JSON.stringify(
      promoCandidates.map((p) => ({
        name: p.name.split("|")[0].trim(),
        stock: p.stockTotal,
        sold30d: p.sold30d,
        daysOfCover: p.daysOfCover,
        price: p.basePrice,
      }))
    ),
  });

  // Chọn mục tiêu cho chiến dịch giảm 700K từ các sản phẩm >= 3 triệu (không gán nhầm củ sạc 490K!)
  const topCand =
    overstockFirst.find((a) => (a.basePrice ?? 0) >= 3_000_000) || promoCandidates[0];
  const topCandPrice = Math.max(3_000_000, topCand?.basePrice ?? 8_000_000);
  const alignedMinOrder = Math.max(
    2_000_000,
    Math.floor((topCandPrice * 0.85) / 500_000) * 500_000
  );

  const fallbackCampaigns: PromoCampaign[] = [
    {
      code: "SALE2H700K",
      title: "Giảm thẳng 700K Smartphone & Thiết bị sẵn hàng — Giao nhanh 2H",
      discountType: "FIXED",
      discountValue: 700_000,
      minOrderAmount: alignedMinOrder,
      targetProduct: topCand?.name.split("|")[0].trim() || "Smartphone & Laptop chính hãng",
      marketingCopy: `🔥 Deal Hot cuối tuần CellphoneS! Nhập SALE2H700K giảm thẳng 700K cho đơn từ ${formatVnd(alignedMinOrder)}, giao siêu tốc 2H + góp 0% — Số lượng có hạn, chốt đơn ngay!`,
    },
    {
      code: "COMBOSAC15",
      title: "Giảm 15% (tối đa 300K) đơn từ 500K — Sạc nhanh & Phụ kiện chính hãng",
      discountType: "PERCENT",
      discountValue: 15,
      maxDiscount: 300_000,
      minOrderAmount: 500_000,
      targetProduct: "Củ sạc nhanh GaN, Pin dự phòng & Tai nghe",
      marketingCopy:
        "⚡ Sạc nhanh chuẩn PD an toàn tuyệt đối cho pin! Nhập mã COMBOSAC15 giảm ngay 15% (tối đa 300K) cho đơn từ 500K — Áp mã ngay tại giỏ hàng CellphoneS!",
    },
    {
      code: "LENDOIAI500",
      title: "Trợ giá thêm 500K lên đời máy mới khi định giá AI Vision (đơn từ 8TR)",
      discountType: "FIXED",
      discountValue: 500_000,
      minOrderAmount: 8_000_000,
      targetProduct: "Flagship iPhone & Samsung Galaxy",
      marketingCopy:
        "📸 Chụp ảnh máy cũ định giá 10 giây — Nhập LENDOIAI500 nhận thêm 500K trợ giá lên đời + góp 0% & ưu đãi Smember. Đổi máy ngay hôm nay!",
    },
  ];

  // Chuẩn hóa chặt từng campaign từ LLM để POST /api/vouchers không bao giờ lỗi!
  const usedCodes = new Set(existingCodes);
  const normalizeCampaign = (raw: Partial<PromoCampaign>, fb: PromoCampaign): PromoCampaign => {
    let code = stripVietnamese(String(raw.code || fb.code))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 16);
    if (code.length < 4) code = fb.code;
    const originalCode = code;
    if (usedCodes.has(code)) {
      let seq = 2;
      while (usedCodes.has(`${originalCode.slice(0, 13)}${seq}`) && seq < 999) {
        seq += 1;
      }
      code = `${originalCode.slice(0, 13)}${seq}`;
    }
    usedCodes.add(code);

    const isPercent = /percent|%/i.test(String(raw.discountType || fb.discountType));
    const discountType: "PERCENT" | "FIXED" = isPercent ? "PERCENT" : "FIXED";

    const parseNum = (v: unknown) => {
      if (typeof v === "number") return v;
      const cleaned = String(v ?? "").replace(/[^\d.,]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", ".");
      return parseFloat(cleaned);
    };

    const rawVal = parseNum(raw.discountValue);
    let discountValue = fb.discountValue;
    if (Number.isFinite(rawVal) && rawVal > 0) {
      if (discountType === "PERCENT") {
        const normalizedPct = rawVal > 0 && rawVal < 1 ? Math.round(rawVal * 100) : Math.round(rawVal);
        discountValue = Math.max(5, Math.min(35, normalizedPct));
      } else {
        discountValue = Math.max(50_000, Math.min(3_000_000, Math.round(rawVal / 10_000) * 10_000));
      }
    } else if (discountType === "PERCENT") {
      discountValue = 15;
    } else if (discountType === "FIXED" && discountValue < 50_000) {
      discountValue = 300_000;
    }

    const rawMax = parseNum(raw.maxDiscount);
    const maxDiscount =
      discountType === "PERCENT"
        ? Number.isFinite(rawMax) && rawMax >= 50_000
          ? Math.min(3_000_000, Math.round(rawMax / 10_000) * 10_000)
          : fb.maxDiscount ?? 500_000
        : undefined;

    const rawMin = parseNum(raw.minOrderAmount);
    let minOrderAmount =
      Number.isFinite(rawMin) && rawMin >= 0
        ? Math.round(rawMin / 100_000) * 100_000
        : fb.minOrderAmount;
    if (discountType === "FIXED" && minOrderAmount < discountValue * 2) {
      minOrderAmount = discountValue * 3;
    }

    const title = (
      typeof raw.title === "string" && raw.title.trim().length >= 8
        ? raw.title.replace(/tồn kho/gi, "sẵn hàng").trim()
        : fb.title
    ).slice(0, 155);

    let marketingCopy =
      typeof raw.marketingCopy === "string" && raw.marketingCopy.trim().length >= 15
        ? raw.marketingCopy.trim()
        : fb.marketingCopy;
    if (originalCode !== code) {
      marketingCopy = marketingCopy.split(originalCode).join(code);
    }
    if (!marketingCopy.toUpperCase().includes(code)) {
      marketingCopy = `${marketingCopy} Nhập mã ${code} ngay tại giỏ hàng!`;
    }

    return {
      code,
      title,
      discountType,
      discountValue,
      maxDiscount,
      minOrderAmount,
      targetProduct:
        typeof raw.targetProduct === "string" && raw.targetProduct.trim()
          ? raw.targetProduct.trim()
          : fb.targetProduct,
      marketingCopy,
    };
  };

  const hasLiveCampaigns = Array.isArray(aiRes.data?.campaigns) && aiRes.data.campaigns.length > 0;
  const campaigns: PromoCampaign[] = [0, 1, 2].map((idx) =>
    normalizeCampaign(
      hasLiveCampaigns ? aiRes.data!.campaigns[idx] || {} : {},
      fallbackCampaigns[idx]
    )
  );

  const promoMode = hasLiveCampaigns ? aiRes.mode : "hybrid-fallback";
  if (promoMode === "gemini-live") {
    await setAiCache(promoCacheKey, "admin-promo", { campaigns, aiMode: "gemini-live" }, 20);
  }

  return {
    totalReviews: reviews.length,
    flaggedCount: spamReviews.length,
    spamCount: spamReviews.length,
    lowRatingCount: lowRatingReviews.length,
    flaggedReviews: spamReviews,
    spamReviews,
    lowRatingReviews,
    cskhHandledIds: getCskhHandledIds(),
    campaigns,
    aiMode: promoMode,
  };
}
