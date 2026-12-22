import { getOrders, getProducts } from "@/lib/data-store";
import { computeDemandForecast } from "@/lib/ai/algorithms";
import { getAiCache, setAiCache } from "@/lib/ai/cache";
import { generateGeminiJson } from "@/lib/ai/gemini";
import { shortHash } from "./helpers";

/**
 * AI SUITE #9: Admin AI Demand & Inventory Forecasting
 */
export async function runAdminDemandForecast(options?: { forceRefresh?: boolean }) {
  const [orders, products] = await Promise.all([getOrders(), getProducts()]);
  const validOrders = orders.filter(
    (o) => o.orderStatus !== "CANCELLED" && o.paymentStatus !== "FAILED"
  );
  const revenueSig = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const perSkuStockSig = shortHash(
    products
      .map((p) => `${p.id}:${p.variants.reduce((vs, v) => vs + v.stockTotal, 0)}`)
      .sort()
      .join("|")
  );
  const latestTs = validOrders.reduce((m, o) => Math.max(m, Date.parse(o.createdAt) || 0), 0);
  const cacheKey = `admin-forecast:v3:${validOrders.length}:${orders.length}:${revenueSig}:${latestTs}:${products.length}:${perSkuStockSig}`;

  if (!options?.forceRefresh) {
    const cached = await getAiCache<Record<string, unknown>>(cacheKey);
    if (cached) return cached;
  }

  const computed = computeDemandForecast(orders, products);
  const allUrgent = computed.inventoryAlerts.filter((a) => a.status === "RESTOCK_URGENT");
  const allWatch = computed.inventoryAlerts.filter((a) => a.status === "WATCH");
  const allOverstock = computed.inventoryAlerts.filter((a) => a.status === "OVERSTOCK");

  interface ForecastNarrativeJson {
    executiveSummary: string;
    restockStrategy: string[];
    clearanceStrategy: string[];
  }

  const aiRes = await generateGeminiJson<ForecastNarrativeJson>({
    systemPrompt: `Bạn là Giám đốc Chuỗi cung ứng AI tại CellphoneS.
Dựa CHÍNH XÁC trên số liệu & ngưỡng cảnh báo (Nhập gấp ≤ 14 ngày, Theo dõi 15–30 ngày, Tồn cao ≥ 90 ngày) bên dưới, hãy tổng hợp chiến lược nhập hàng và xả kho ngắn gọn.
QUY TẮC: Không dùng markdown **, dùng đúng đơn vị "sp" (sản phẩm) thay vì gọi tất cả là "máy", tuyệt đối không bịa số ngoài JSON.
Trả về JSON: { "executiveSummary": "2 câu súc tích", "restockStrategy": ["...", "..."], "clearanceStrategy": ["...", "..."] }`,
    userPrompt: JSON.stringify({
      summaryCounts: {
        urgentCount: allUrgent.length,
        watchCount: allWatch.length,
        overstockCount: allOverstock.length,
      },
      history: computed.history,
      forecastNextMonth: computed.forecastNextMonth,
      topUrgent: allUrgent.slice(0, 5),
      topWatch: allWatch.slice(0, 3),
      topOverstock: allOverstock.slice(0, 4),
    }),
  });

  const roundMil = (v: number) => Math.round(v / 1_000_000).toLocaleString("vi-VN");
  const growthPct = computed.forecastNextMonth.growthPercent;
  const growthText =
    growthPct > 0 ? `tăng ${growthPct}%` : growthPct < 0 ? `giảm ${Math.abs(growthPct)}%` : "đi ngang";
  const nextMonthShort = `${computed.forecastNextMonth.monthIso.slice(5)}/${computed.forecastNextMonth.monthIso.slice(0, 4)}`;

  const fallbackNarrative: ForecastNarrativeJson = {
    executiveSummary: `Dự báo tháng ${nextMonthShort} đạt khoảng ${roundMil(computed.forecastNextMonth.revenue)} triệu đ (~${computed.forecastNextMonth.orders} đơn hàng, ${growthText} so với tháng hoàn tất gần nhất). Toàn kho hiện có ${allUrgent.length} SKU cần nhập gấp (tồn ≤ 14 ngày), ${allWatch.length} SKU cần theo dõi (15–30 ngày) và ${allOverstock.length} SKU tồn cao (≥ 90 ngày).`,
    restockStrategy:
      allUrgent.length > 0
        ? allUrgent.slice(0, 3).map(
            (u) =>
              `Nhập bổ sung +${u.recommendedRestock} sp cho ${u.name.split("|")[0].trim()} (tồn ${u.stockTotal}, bán ${u.sold30d} sp/30N, chỉ đủ bán ${u.daysOfCover} ngày — dự toán ~${roundMil(u.recommendedRestock * u.basePrice)} triệu đ).`
          )
        : allWatch.length > 0
        ? allWatch.slice(0, 2).map(
            (w) =>
              `Theo dõi sát & lên kế hoạch nhập +${w.recommendedRestock} sp cho ${w.name.split("|")[0].trim()} (hiện còn ${w.stockTotal} sp, đủ bán ${w.daysOfCover} ngày).`
          )
        : ["Không có SKU nào chạm ngưỡng cạn kho ≤ 14 ngày; duy trì lịch nhập định kỳ theo kế hoạch."],
    clearanceStrategy:
      allOverstock.length > 0
        ? allOverstock.slice(0, 3).map((o) =>
            o.basePrice < 3_000_000
              ? `Ghép Combo mua kèm điện thoại/laptop giảm 10–15% để giải phóng ${o.stockTotal} sp ${o.name.split("|")[0].trim()} (bán ${o.sold30d} sp/30N).`
              : `Chạy Flash Sale cuối tuần kèm trợ giá Thu cũ & Smember cho ${o.name.split("|")[0].trim()} (tồn ${o.stockTotal} sp, bán ${o.sold30d} sp/30N — giải phóng ~${roundMil(o.stockTotal * o.basePrice)} triệu đ vốn đọng).`
          )
        : ["Tỷ lệ quay vòng tồn kho toàn hệ thống đang khỏe mạnh, tiếp tục duy trì lịch Flash Sale định kỳ."],
  };

  const cleanStrArr = (arr: unknown, fb: string[]) => {
    if (!Array.isArray(arr)) return fb;
    const out = arr.map((s) => String(s ?? "").replace(/\*\*/g, "").trim()).filter(Boolean);
    return out.length > 0 ? out : fb;
  };

  const payload = {
    ...computed,
    summaryCounts: {
      urgent: allUrgent.length,
      watch: allWatch.length,
      overstock: allOverstock.length,
      healthy: computed.inventoryAlerts.filter((a) => a.status === "HEALTHY").length,
    },
    narrative: {
      executiveSummary:
        typeof aiRes.data?.executiveSummary === "string" && aiRes.data.executiveSummary.trim()
          ? aiRes.data.executiveSummary.replace(/\*\*/g, "").trim()
          : fallbackNarrative.executiveSummary,
      restockStrategy: cleanStrArr(aiRes.data?.restockStrategy, fallbackNarrative.restockStrategy),
      clearanceStrategy: cleanStrArr(aiRes.data?.clearanceStrategy, fallbackNarrative.clearanceStrategy),
    },
    aiMode: aiRes.mode,
  };

  if (aiRes.mode === "gemini-live") {
    await setAiCache(cacheKey, "admin-forecast", payload, 30);
  }
  return payload;
}
