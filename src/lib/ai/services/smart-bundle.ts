import { getProductBySlug, getProducts } from "@/lib/data-store";
import { formatVnd } from "@/lib/format";
import { computeCompatibleBundles } from "@/lib/ai/algorithms";
import { getAiCache, setAiCache } from "@/lib/ai/cache";
import { generateGeminiJson } from "@/lib/ai/gemini";

/**
 * AI SUITE #6: Smart Bundle Compatible Accessories + AI Installment Advisor
 */
export async function runSmartBundleAndInstallment(input: {
  productSlugOrId: string;
  variantId?: string;
  monthlyIncome?: number;
  downPaymentPercent?: number;
  skipBundles?: boolean;
}) {
  const [product, allProducts] = await Promise.all([
    getProductBySlug(input.productSlugOrId),
    getProducts(),
  ]);
  if (!product) return null;

  const variant =
    (input.variantId ? product.variants.find((v) => v.id === input.variantId) : undefined) ||
    product.variants[0];

  const effectivePrice =
    product.isFlashSale &&
    product.flashSalePrice &&
    (!variant || variant.id === product.variants[0]?.id)
      ? Math.min(product.flashSalePrice, variant?.price ?? product.basePrice)
      : variant?.price ?? product.basePrice;

  const variantLabel = variant ? `${variant.storage} - ${variant.colorName}` : "Tiêu chuẩn";
  const bundles = input.skipBundles ? [] : computeCompatibleBundles(product, allProducts);

  const MIN_INSTALLMENT_PRICE = 3_000_000;
  const eligible = effectivePrice >= MIN_INSTALLMENT_PRICE;

  const rawDown = input.downPaymentPercent ?? 20;
  const downPct = Number.isFinite(rawDown) ? Math.max(0, Math.min(80, Math.round(rawDown))) : 20;
  const downPayment = Math.round((effectivePrice * downPct) / 100);
  const financed = Math.max(0, effectivePrice - downPayment);
  const rawIncome = input.monthlyIncome ?? 15_000_000;
  const income = Number.isFinite(rawIncome) && rawIncome >= 1_000_000 ? Math.round(rawIncome) : 15_000_000;
  const safeMonthlyCap = income * 0.22;

  const plans = [3, 6, 9, 12].map((months) => {
    const monthlyPayment = Math.round(financed / months);
    const incomeRatioPct = Math.round((monthlyPayment / income) * 100);
    return {
      months,
      downPayment,
      monthlyPayment,
      interestRate: 0,
      incomeRatioPct,
      safetyLevel: (incomeRatioPct <= 22 ? "safe" : incomeRatioPct <= 35 ? "caution" : "high") as
        | "safe"
        | "caution"
        | "high",
      recommended: false,
    };
  });

  const bestPlan = plans.find((pl) => pl.monthlyPayment <= safeMonthlyCap) ?? plans[plans.length - 1];
  bestPlan.recommended = eligible;
  const isOverSafeCap = eligible && bestPlan.monthlyPayment > safeMonthlyCap;

  // Tính mức trả trước đề xuất để khoản góp 12 tháng <= 22% thu nhập
  const maxSafeFinanced12 = Math.round(safeMonthlyCap * 12);
  const suggestedDownPct = isOverSafeCap
    ? Math.min(80, Math.max(downPct + 10, Math.ceil(((effectivePrice - maxSafeFinanced12) / effectivePrice) * 100 / 5) * 5))
    : downPct;

  let financeAdvice = !eligible
    ? `Sản phẩm có giá ưu đãi ${formatVnd(effectivePrice)} (dưới mức tối thiểu 3.000.000đ để mở hồ sơ trả góp 0%). Anh/chị có thể thanh toán trực tiếp qua VietQR hoặc gộp thêm sản phẩm khác cho đơn từ 3 triệu để hưởng trả góp 0% nhé!`
    : isOverSafeCap
    ? `Với thu nhập ${formatVnd(income)}/tháng và trả trước ${downPct}%, khoản góp kỳ hạn 12 tháng (${formatVnd(bestPlan.monthlyPayment)}/tháng) đang chiếm ${bestPlan.incomeRatioPct}% thu nhập — cao hơn ngưỡng an toàn 22%. Anh/chị nên nâng trả trước lên khoảng ${suggestedDownPct}% hoặc kết hợp Thu cũ lên đời (trợ giá đến 4 triệu) để dòng tiền thật nhẹ nhàng ạ!`
    : `Với thu nhập ${formatVnd(income)}/tháng và trả trước ${downPct}% (${formatVnd(downPayment)}), gói Trả góp 0% kỳ hạn ${bestPlan.months} tháng (${formatVnd(bestPlan.monthlyPayment)}/tháng, chỉ chiếm ${bestPlan.incomeRatioPct}% thu nhập) là lựa chọn tối ưu giúp anh/chị sở hữu ngay máy mới mà vẫn giữ dòng tiền cực kỳ an toàn!`;

  let aiMode: "gemini-live" | "hybrid-fallback" = "hybrid-fallback";

  if (eligible && input.monthlyIncome) {
    const incomeBucket = Math.round(income / 1_000_000);
    const cacheKey = `installment:v3:${product.id}:${variant?.id || "default"}:${effectivePrice}:${incomeBucket}m:${downPct}`;
    const cachedAdvice = await getAiCache<{ advice: string; aiMode: "gemini-live" }>(cacheKey);
    if (cachedAdvice) {
      financeAdvice = cachedAdvice.advice;
      aiMode = cachedAdvice.aiMode;
    } else {
      const aiRes = await generateGeminiJson<{ advice: string }>({
        systemPrompt: `Bạn là cố vấn tài chính trả góp 0% tận tâm tại CellphoneS.
Viết 2 câu lời khuyên tiếng Việt tự nhiên, minh bạch (KHÔNG dùng markdown **). Nếu tỷ lệ góp <= 22% thu nhập, động viên khách yên tâm sở hữu ngay; nếu > 22%, khuyên chân thành tăng trả trước hoặc kết hợp Thu cũ lên đời để nhẹ dòng tiền.
Trả về JSON: { "advice": "..." }`,
        userPrompt: `Sản phẩm: ${product.name} (${variantLabel}), Giá ưu đãi: ${formatVnd(effectivePrice)}, Thu nhập khách: ${formatVnd(income)}/tháng, Trả trước ${downPct}% (${formatVnd(downPayment)}), Gói đề xuất: ${bestPlan.months} tháng (${formatVnd(bestPlan.monthlyPayment)}/tháng, chiếm ${bestPlan.incomeRatioPct}% thu nhập, vượt ngưỡng an toàn 22%: ${isOverSafeCap ? "CÓ" : "KHÔNG"}).`,
      });
      if (typeof aiRes.data?.advice === "string" && aiRes.data.advice.trim()) {
        financeAdvice = aiRes.data.advice.replace(/\*\*/g, "").trim();
        aiMode = aiRes.mode;
        if (aiRes.mode === "gemini-live") {
          await setAiCache(cacheKey, "installment-advisor", { advice: financeAdvice, aiMode: "gemini-live" }, 45);
        }
      }
    }
  }

  return {
    productId: product.id,
    variantLabel,
    effectivePrice,
    isFlashSale: Boolean(product.isFlashSale && product.flashSalePrice && effectivePrice <= product.flashSalePrice),
    eligible,
    isOverSafeCap,
    suggestedDownPct,
    bundles,
    installmentPlans: plans,
    financeAdvice,
    aiMode,
  };
}
