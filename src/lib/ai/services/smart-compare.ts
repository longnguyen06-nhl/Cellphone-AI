import type { PersonaKey, ProductRecord } from "@/types";
import { getProductBySlug, getProducts } from "@/lib/data-store";
import { formatVnd } from "@/lib/format";
import {
  computeFitScores,
  detectProductArchetype,
  getEffectivePrice,
  PERSONA_LABELS,
  stripVietnamese,
} from "@/lib/ai/algorithms";
import { getAiCache, setAiCache } from "@/lib/ai/cache";
import { generateGeminiJson } from "@/lib/ai/gemini";
import { shortHash } from "./helpers";

/**
 * AI SUITE #2: AI Smart Compare, Fit Score & Spec Explainer
 */
export async function runSmartCompare(productSlugsOrIds: string[], persona: PersonaKey = "gaming") {
  const all = await getProducts();
  const uniqueKeys = Array.from(new Set(productSlugsOrIds.map((k) => String(k).trim()).filter(Boolean)));
  const seenProdIds = new Set<string>();
  const selected = uniqueKeys
    .map((key) => all.find((p) => p.id === key || p.slug === key))
    .filter((p): p is ProductRecord => {
      if (!p || seenProdIds.has(p.id)) return false;
      seenProdIds.add(p.id);
      return true;
    })
    .slice(0, 3);

  if (selected.length < 2) {
    return {
      error: "Vui lòng chọn ít nhất 2 sản phẩm khác nhau để AI so sánh chính xác.",
      tooFew: true as const,
    };
  }

  const fitMatrix = selected.map((p) => ({
    productId: p.id,
    slug: p.slug,
    name: p.name,
    price: getEffectivePrice(p),
    scores: computeFitScores(p),
  }));

  const archetypes = Array.from(new Set(selected.map((p) => detectProductArchetype(p))));
  const categoryMismatch =
    archetypes.length > 1 &&
    !archetypes.every((a) => a === "phone" || a === "tablet");

  const hasApplicablePersona = fitMatrix.some(
    (f) => f.scores.find((s) => s.persona === persona)?.applicable !== false
  );

  const personaWinner = [...fitMatrix].sort((a, b) => {
    const scoreA = a.scores.find((s) => s.persona === persona);
    const scoreB = b.scores.find((s) => s.persona === persona);
    const sa = scoreA?.applicable === false ? -1 : scoreA?.score ?? 0;
    const sb = scoreB?.applicable === false ? -1 : scoreB?.score ?? 0;
    if (sb !== sa) return sb - sa;
    return a.price - b.price;
  })[0];

  const runnerUp = fitMatrix.find((x) => x.productId !== personaWinner.productId);
  const winnerScore = personaWinner.scores.find((s) => s.persona === persona)?.score ?? 85;
  const priceDiff = runnerUp ? personaWinner.price - runnerUp.price : 0;

  const contentSig = shortHash(
    selected.map((p) => `${p.id}:${getEffectivePrice(p)}:${JSON.stringify(p.specs)}`).sort().join("|")
  );
  const cacheKey = `compare:v2:${selected.map((p) => p.id).sort().join(",")}:${persona}:${contentSig}`;

  interface CompareJson {
    headline: string;
    winnerProductId: string;
    winnerReason: string;
    plainLanguageDifferences: { criterion: string; analysis: string }[];
    buyerAdviceByNeed: { need: string; pickName: string; reason: string }[];
  }

  const cachedVerdict = await getAiCache<{ aiVerdict: CompareJson; aiMode: "gemini-live" }>(cacheKey);
  if (cachedVerdict) {
    return {
      persona,
      personaLabel: PERSONA_LABELS[persona],
      categoryMismatch,
      products: selected,
      fitMatrix,
      aiVerdict: cachedVerdict.aiVerdict,
      aiMode: cachedVerdict.aiMode,
    };
  }

  const mainArch = archetypes[0];
  const criteriaGuide =
    mainArch === "laptop"
      ? "CPU/GPU & Công việc nặng, Màn hình & Tính di động, Pin & Cổng kết nối, Giá trị đầu tư"
      : mainArch === "audio"
      ? "Chất âm & Chống ồn ANC, Cảm giác đeo & Micro, Thời lượng pin, Giá trị đầu tư"
      : mainArch === "charger"
      ? "Công suất & Tốc độ sạc, Số cổng & Độ tương thích, Tản nhiệt & An toàn pin, Giá trị đầu tư"
      : "Hiệu năng & Độ mượt thực tế, Camera & Trải nghiệm hình ảnh, Pin & Tốc độ sạc, Giá trị đầu tư & Ưu đãi";

  const aiRes = await generateGeminiJson<CompareJson>({
    systemPrompt: `Bạn là chuyên gia tư vấn bán lẻ công nghệ của CellphoneS Việt Nam.
So sánh các sản phẩm được cung cấp theo hồ sơ nhu cầu "${PERSONA_LABELS[persona]}" bằng ngôn ngữ đời thường, khách quan và thuyết phục giúp khách dễ chọn mua.
QUY TẮC:
1. "winnerProductId" PHẢI là 1 trong các id chính xác trong danh sách (ưu tiên đồng bộ với điểm Fit Score cao nhất trừ khi có lý do giá trị vượt trội).
2. ${categoryMismatch ? "Các sản phẩm đang KHÁC nhóm danh mục — hãy nhắc khéo trong headline rằng đây là 2 nhóm thiết bị bổ trợ nhau thay vì cạnh tranh trực tiếp." : `Dùng đúng 4 tiêu chí thực tế: ${criteriaGuide}.`}
3. Không dùng ký tự markdown ** trong JSON, viết câu văn gọn, tự nhiên, có con số thực tế.
Trả về JSON:
{
  "headline": "Kết luận ngắn gọn 1 câu giàu sức thuyết phục",
  "winnerProductId": "id sản phẩm",
  "winnerReason": "2-3 câu phân tích chênh lệch thực tế & giá trị đáng tiền",
  "plainLanguageDifferences": [
    { "criterion": "...", "analysis": "..." }
  ],
  "buyerAdviceByNeed": [
    { "need": "Nếu bạn ưu tiên...", "pickName": "Tên SP", "reason": "Lý do chốt đơn cụ thể" }
  ]
}`,
    userPrompt: JSON.stringify({
      persona: PERSONA_LABELS[persona],
      suggestedWinnerId: personaWinner.productId,
      products: selected.map((p) => {
        const eff = getEffectivePrice(p);
        const fm = fitMatrix.find((x) => x.productId === p.id);
        return {
          id: p.id,
          name: p.name,
          category: p.categoryName,
          effectivePrice: eff,
          originalPrice: p.originalPrice,
          discount: Math.max(0, p.originalPrice - eff),
          fitScoreForPersona: fm?.scores.find((s) => s.persona === persona)?.score ?? 0,
          specs: p.specs,
          highlights: p.highlights,
        };
      }),
    }),
  });

  const priceDeltaNote =
    runnerUp && Math.abs(priceDiff) >= 200_000
      ? priceDiff < 0
        ? ` lại tiết kiệm hơn ${formatVnd(Math.abs(priceDiff))}`
        : ` (chênh ${formatVnd(priceDiff)} đổi lấy nâng cấp rõ rệt)`
      : "";

  const fallbackVerdict: CompareJson = {
    headline: categoryMismatch
      ? `Hai sản phẩm thuộc hai nhóm khác nhau (${selected.map((p) => p.categoryName).join(" & ")}) — phù hợp mua kết hợp thay vì thay thế nhau.`
      : !hasApplicablePersona
      ? `Nhóm ${selected[0]?.categoryName || "thiết bị này"} không chấm điểm trực tiếp cho tiêu chí "${PERSONA_LABELS[persona]}" — hãy chuyển sang "Pin trâu & Bền bỉ" hoặc "Sinh viên & Tối ưu giá" để đối chiếu sát nhất.`
      : `Chọn ${personaWinner.name.split("|")[0].trim()} cho nhu cầu ${PERSONA_LABELS[persona]} — dẫn đầu ${winnerScore}/100${priceDeltaNote}.`,
    winnerProductId: hasApplicablePersona ? personaWinner.productId : "",
    winnerReason: categoryMismatch
      ? `Mỗi thiết bị đảm nhiệm một vai trò riêng biệt trong hệ sinh thái công nghệ. Bạn có thể bấm chọn thêm sản phẩm cùng danh mục để đối đầu trực tiếp chính xác hơn.`
      : !hasApplicablePersona
      ? `Các sản phẩm đang so sánh đều không chuyên cho tiêu chí "${PERSONA_LABELS[persona]}". Anh/chị có thể so trực tiếp giá bán (${selected.map((p) => `${p.name.split("|")[0].trim()}: ${formatVnd(getEffectivePrice(p))}`).join(" vs ")}) hoặc chọn hồ sơ nhu cầu phù hợp hơn ở thanh phía trên.`
      : `${personaWinner.name.split("|")[0].trim()} ghi điểm cao nhất (${winnerScore}/100) ở mức giá ${formatVnd(personaWinner.price)}, nổi bật nhờ ${personaWinner.scores.find((s) => s.persona === persona)?.reasons[0]?.toLowerCase() || "cấu hình cân bằng"} — hỗ trợ trả góp 0% và giảm thêm Smember tại CellphoneS.`,
    plainLanguageDifferences:
      mainArch === "charger"
        ? [
            {
              criterion: "Công suất & Tốc độ sạc nhanh",
              analysis: selected.map((p) => `${p.name.split("|")[0].trim()}: ${p.specs["Công suất"] || p.specs["Công suất tối đa"] || "Sạc nhanh PD/PPS"}`).join(" · "),
            },
            {
              criterion: "Độ an toàn & Bảo hành",
              analysis: selected.map((p) => `${p.name.split("|")[0].trim()}: ${p.specs["Bảo hành"] || p.specs["Công nghệ"] || "Chính hãng an toàn cho pin"}`).join(" · "),
            },
            {
              criterion: "Mức giá & Tiết kiệm",
              analysis: selected.map((p) => `${p.name.split("|")[0].trim()}: ${formatVnd(getEffectivePrice(p))}`).join(" · "),
            },
          ]
        : [
            {
              criterion: "Hiệu năng & Trải nghiệm sử dụng",
              analysis: selected.map((p) => `${p.name.split("|")[0].trim()}: ${p.specs["Chipset"] || p.specs["Cảm biến"] || p.highlights[0]}`).join(" · "),
            },
            {
              criterion: mainArch === "laptop" ? "Màn hình & Tính di động" : "Camera & Hiển thị",
              analysis: selected
                .map((p) => `${p.name.split("|")[0].trim()}: ${p.specs["Camera sau"] || p.specs["Kích thước màn hình"] || p.specs["Trọng lượng"] || "Hoàn thiện sắc nét"}`)
                .join(" · "),
            },
            {
              criterion: "Thời lượng Pin & Sạc nhanh",
              analysis: selected
                .map((p) => `${p.name.split("|")[0].trim()}: ${p.specs["Pin"] || p.specs["Thời lượng pin"] || p.specs["Công suất"] || p.specs["Công suất tối đa"] || "Bền bỉ ổn định"}`)
                .join(" · "),
            },
            {
              criterion: "Chi phí đầu tư & Ưu đãi",
              analysis: selected
                .map((p) => {
                  const eff = getEffectivePrice(p);
                  const save = Math.max(0, p.originalPrice - eff);
                  return `${p.name.split("|")[0].trim()}: ${formatVnd(eff)}${save > 0 ? ` (giảm ${formatVnd(save)})` : ""}`;
                })
                .join(" · "),
            },
          ],
    buyerAdviceByNeed: (() => {
      const usedPersonas = new Set<string>();
      return selected.map((p) => {
        const sortedScores = [...(fitMatrix.find((f) => f.productId === p.id)?.scores || [])]
          .filter((s) => s.applicable !== false)
          .sort((a, b) => b.score - a.score);
        const pickedScore =
          sortedScores.find((s) => !usedPersonas.has(s.persona)) || sortedScores[0];
        if (pickedScore) usedPersonas.add(pickedScore.persona);
        const needLabel =
          pickedScore?.label || p.needTags[0] || p.brandName;
        return {
          need: `Nếu bạn ưu tiên ${needLabel}`,
          pickName: p.name.split("|")[0].trim(),
          reason: `${p.highlights[0] || p.shortDescription} — giá ưu đãi ${formatVnd(getEffectivePrice(p))}.`,
        };
      });
    })(),
  };

  // Chuẩn hóa winnerProductId (chấp nhận cả slug mà Gemini đôi khi trả nhầm)
  let resolvedWinnerId = fallbackVerdict.winnerProductId;
  if (typeof aiRes.data?.winnerProductId === "string") {
    const wMatch = selected.find(
      (p) => p.id === aiRes.data?.winnerProductId || p.slug === aiRes.data?.winnerProductId
    );
    if (wMatch) resolvedWinnerId = wMatch.id;
  }

  const validDiffs =
    Array.isArray(aiRes.data?.plainLanguageDifferences)
      ? aiRes.data.plainLanguageDifferences
          .filter((d) => d && typeof d.criterion === "string" && typeof d.analysis === "string" && d.criterion.trim() && d.analysis.trim())
      : [];

  const validAdvice =
    Array.isArray(aiRes.data?.buyerAdviceByNeed)
      ? aiRes.data.buyerAdviceByNeed
          .filter((b) => b && typeof b.need === "string" && typeof b.pickName === "string" && typeof b.reason === "string")
      : [];

  const aiVerdict: CompareJson = {
    headline: typeof aiRes.data?.headline === "string" && aiRes.data.headline.trim() ? aiRes.data.headline.trim() : fallbackVerdict.headline,
    winnerProductId: resolvedWinnerId,
    winnerReason: typeof aiRes.data?.winnerReason === "string" && aiRes.data.winnerReason.trim() ? aiRes.data.winnerReason.trim() : fallbackVerdict.winnerReason,
    plainLanguageDifferences: validDiffs.length > 0 ? validDiffs : fallbackVerdict.plainLanguageDifferences,
    buyerAdviceByNeed: validAdvice.length > 0 ? validAdvice : fallbackVerdict.buyerAdviceByNeed,
  };

  if (aiRes.mode === "gemini-live") {
    await setAiCache(cacheKey, "smart-compare", { aiVerdict, aiMode: "gemini-live" }, 30);
  }

  return {
    persona,
    personaLabel: PERSONA_LABELS[persona],
    categoryMismatch,
    products: selected,
    fitMatrix,
    aiVerdict,
    aiMode: aiRes.mode,
  };
}

export async function runExplainProductSpecs(slugOrId: string) {
  const product = await getProductBySlug(slugOrId);
  if (!product) return null;

  const fitScores = computeFitScores(product);
  const archetype = detectProductArchetype(product);
  const effPrice = getEffectivePrice(product);
  const contentSig = shortHash(`${effPrice}:${JSON.stringify(product.specs)}`);
  const cacheKey = `spec-explain:v2:${product.id}:${contentSig}`;

  interface ExplainJson {
    oneLineTakeaway: string;
    plainSpecs: { label: string; rawSpec: string; realWorldMeaning: string }[];
    shouldBuyIf: string[];
    skipIf: string[];
  }

  const cached = await getAiCache<{ explanation: ExplainJson; aiMode: "gemini-live" }>(cacheKey);
  if (cached) {
    return {
      productId: product.id,
      fitScores,
      explanation: cached.explanation,
      aiMode: cached.aiMode,
    };
  }

  // Chọn 6 thông số QUAN TRỌNG NHẤT theo danh mục (không để iPhone 18 Pro bị cắt mất Màn hình, Camera & Pin!)
  const priorityKeys = [
    "Kích thước màn hình",
    "Công nghệ màn hình",
    "Chipset",
    "Card đồ họa",
    "Camera sau",
    "Pin",
    "Thời lượng pin",
    "Dung lượng RAM",
    "Bộ nhớ trong",
    "Công suất",
    "Công suất tối đa",
    "Chống ồn",
    "Cảm biến",
    "Tiêu cự",
    "Trọng lượng",
    "Bảo hành",
  ];
  const allSpecEntries = Object.entries(product.specs);
  const prioritizedEntries = [
    ...priorityKeys
      .map((k) => allSpecEntries.find(([ek]) => ek === k))
      .filter((x): x is [string, string] => Boolean(x)),
    ...allSpecEntries.filter(([ek]) => !priorityKeys.includes(ek)),
  ].slice(0, 6);

  const aiRes = await generateGeminiJson<ExplainJson>({
    systemPrompt: `Bạn là chuyên gia giải thích thông số công nghệ thân thiện tại CellphoneS.
Hãy dịch các thông số kỹ thuật khô khan thành trải nghiệm đời thực dễ hiểu, đúng loại sản phẩm (${product.categoryName}) giúp khách hàng yên tâm xuống tiền.
QUY TẮC: Không dùng markdown **, không bịa thông số, nêu 3 lý do "Nên mua nếu..." cụ thể và 1-2 lưu ý "Cân nhắc nếu..." khách quan.
Trả về JSON:
{
  "oneLineTakeaway": "1 câu tóm gọn giá trị đáng tiền nhất của sản phẩm",
  "plainSpecs": [{ "label": "Tên tiêu chí", "rawSpec": "Thông số gốc", "realWorldMeaning": "Ý nghĩa sử dụng thực tế" }],
  "shouldBuyIf": ["...", "...", "..."],
  "skipIf": ["..."]
}`,
    userPrompt: JSON.stringify({
      name: product.name,
      category: product.categoryName,
      effectivePrice: effPrice,
      originalPrice: product.originalPrice,
      keySpecs: Object.fromEntries(prioritizedEntries),
      highlights: product.highlights,
    }),
  });

  const translateSpecLine = (label: string, rawSpec: string): string => {
    const l = stripVietnamese(label);
    const v = stripVietnamese(rawSpec);
    if (l.includes("man hinh")) {
      if (archetype === "charger") return "Màn hình LED hiển thị trực quan công suất sạc & phần trăm pin theo thời gian thực.";
      return /120hz|144hz|165hz|240hz/.test(v)
        ? "Màn hình tần số quét cao cho cảm giác cuộn lướt cực mượt, hiển thị sắc nét kể cả ngoài trời nắng."
        : "Hiển thị sắc nét, màu sắc dịu mắt cho học tập, làm việc và giải trí hằng ngày.";
    }
    if (l.includes("chip") || l.includes("cpu") || l.includes("do hoa") || l.includes("gpu")) {
      if (archetype === "watch") return "Chip tiết kiệm điện giúp đồng hồ phản hồi mượt từng thao tác vuốt chạm & đo sức khỏe chính xác.";
      return "Xử lý mượt mà đa nhiệm, ứng dụng AI, chỉnh sửa ảnh/video và giữ độ ổn định nhiều năm sử dụng.";
    }
    if (l.includes("ram")) return "Chuyển đổi qua lại hàng chục ứng dụng và tab công việc mượt mà không lo tải lại.";
    if (l.includes("bo nho") || l.includes("o cung")) return "Thoải mái lưu hàng nghìn ảnh sắc nét, video 4K và tài liệu học tập/làm việc lâu dài.";
    if (l.includes("camera")) return "Chụp ảnh chân dung xóa phông tự nhiên, bắt sáng tốt khi chụp đêm và quay video chống rung ổn định.";
    if (l.includes("pin")) return "Đáp ứng trọn vẹn ngày dài cường độ cao, giúp bạn yên tâm ra ngoài mà không lo tìm ổ cắm.";
    if (l.includes("cong suat")) return "Sạc nhanh chuẩn PD/PPS an toàn cho tuổi thọ pin, rút ngắn đáng kể thời gian chờ sạc.";
    if (l.includes("trong luong")) return "Thiết kế gọn nhẹ cầm nắm và mang theo hằng ngày cực kỳ thoải mái.";
    if (l.includes("tieu cu") || l.includes("ngam")) return "Đáp ứng linh hoạt từ chụp phong cảnh, đời thường đến chân dung xóa phông chuyên nghiệp.";
    if (l.includes("cam bien") || l.includes("ket noi")) return "Độ chính xác cao, phản hồi tức thì không độ trễ cho cả làm việc lẫn giải trí Esports.";
    return `${rawSpec} — tối ưu tốt cho nhu cầu sử dụng thực tế trong tầm giá ${formatVnd(effPrice)}.`;
  };

  const fallbackExplain: ExplainJson = {
    oneLineTakeaway: product.shortDescription,
    plainSpecs: prioritizedEntries.map(([label, rawSpec]) => ({
      label,
      rawSpec: String(rawSpec),
      realWorldMeaning: translateSpecLine(label, String(rawSpec)),
    })),
    shouldBuyIf:
      product.highlights.length >= 2
        ? product.highlights.slice(0, 3)
        : [
            product.highlights[0] || product.shortDescription,
            `Mức giá ưu đãi ${formatVnd(effPrice)} kèm chính sách bảo hành chính hãng 12 tháng tại CellphoneS.`,
            "Hỗ trợ giao nhanh 2 giờ, ưu đãi Smember và đổi trả minh bạch.",
          ],
    skipIf: [
      effPrice >= 28_000_000
        ? "Bạn muốn tối ưu ngân sách dưới 20 triệu — có thể tham khảo thêm các mẫu tầm trung đang Hot Sale tại CellphoneS."
        : "Bạn cần nhu cầu chuyên biệt khác phân khúc hoặc muốn trải nghiệm trực tiếp trước tại cửa hàng CellphoneS gần nhất.",
    ],
  };

  const validPlainSpecs = Array.isArray(aiRes.data?.plainSpecs)
    ? aiRes.data.plainSpecs.filter(
        (s) => s && typeof s.label === "string" && typeof s.rawSpec === "string" && typeof s.realWorldMeaning === "string"
      )
    : [];

  const explanation: ExplainJson = {
    oneLineTakeaway:
      typeof aiRes.data?.oneLineTakeaway === "string" && aiRes.data.oneLineTakeaway.trim()
        ? aiRes.data.oneLineTakeaway.trim()
        : fallbackExplain.oneLineTakeaway,
    plainSpecs: validPlainSpecs.length > 0 ? validPlainSpecs : fallbackExplain.plainSpecs,
    shouldBuyIf:
      Array.isArray(aiRes.data?.shouldBuyIf) && aiRes.data.shouldBuyIf.length > 0
        ? aiRes.data.shouldBuyIf.map((s) => String(s).trim()).filter(Boolean)
        : fallbackExplain.shouldBuyIf,
    skipIf:
      Array.isArray(aiRes.data?.skipIf) && aiRes.data.skipIf.length > 0
        ? aiRes.data.skipIf.map((s) => String(s).trim()).filter(Boolean)
        : fallbackExplain.skipIf,
  };

  if (aiRes.mode === "gemini-live") {
    await setAiCache(cacheKey, "spec-explain", { explanation, aiMode: "gemini-live" }, 60);
  }

  return {
    productId: product.id,
    fitScores,
    explanation,
    aiMode: aiRes.mode,
  };
}
