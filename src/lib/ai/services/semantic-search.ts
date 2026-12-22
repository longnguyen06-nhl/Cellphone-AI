import { getProducts } from "@/lib/data-store";
import { formatVnd } from "@/lib/format";
import { getEffectivePrice, semanticRankProducts } from "@/lib/ai/algorithms";
import { generateGeminiJson } from "@/lib/ai/gemini";

/**
 * AI SUITE #4: AI Semantic & Visual Search (Tìm bằng mô tả tự nhiên & hình ảnh — Guardrails chặt!)
 */
export async function runSemanticAndVisualSearch(input: {
  query?: string;
  imageBase64?: string;
  imageMimeType?: string;
}) {
  const products = await getProducts();

  // A. Visual Search bằng ảnh upload
  if (input.imageBase64) {
    interface VisualSearchJson {
      isTechProduct?: boolean;
      nonTechReason?: string;
      recognizedLabel?: string;
      keywords?: string;
      categoryHint?: string;
      explanation?: string;
    }

    const aiVision = await generateGeminiJson<VisualSearchJson>({
      systemPrompt: `Bạn là AI nhận diện sản phẩm công nghệ cho tính năng Tìm kiếm bằng hình ảnh tại CellphoneS.
QUY TẮC BẮT BUỘC:
1. Kiểm tra ảnh người dùng tải lên có phải thiết bị công nghệ thuộc danh mục CellphoneS không (điện thoại, laptop, máy tính bảng, tai nghe, loa, đồng hồ thông minh, ống kính/camera, chuột gaming, củ sạc, pin dự phòng, mặt nạ làm đẹp LED).
2. Nếu ảnh là đồ ăn, thú cưng, người/selfie, bài tập, phong cảnh, quần áo, xe cộ hoặc ảnh mờ không rõ sản phẩm → đặt "isTechProduct": false, "categoryHint": "non-tech" và giải thích thân thiện trong "nonTechReason".
3. Nếu đúng sản phẩm công nghệ → đặt "isTechProduct": true, nhận diện chính xác dòng sản phẩm và trả về từ khóa tiếng Việt/Anh chuẩn xác.
Trả về JSON:
{
  "isTechProduct": true,
  "nonTechReason": "",
  "recognizedLabel": "Tên loại sản phẩm nhận diện bằng tiếng Việt",
  "keywords": "3-6 từ khóa tìm kiếm chính xác",
  "categoryHint": "dien-thoai | laptop | may-tinh-bang | am-thanh | dong-ho | phu-kien | non-tech",
  "explanation": "1 câu nhận xét tự nhiên về sản phẩm trong ảnh & gợi ý deal tương đồng"
}`,
      userPrompt: `Nhận diện sản phẩm công nghệ trong ảnh này để tìm mẫu tương tự trong kho CellphoneS. Gợi ý bổ sung từ khách hàng (nếu có): "${(input.query || "").slice(0, 150)}"`,
      imageBase64: input.imageBase64,
      imageMimeType: input.imageMimeType,
    });

    if (aiVision.data?.isTechProduct === false || aiVision.data?.categoryHint === "non-tech") {
      return {
        mode: "visual" as const,
        isOffTopic: true,
        recognizedLabel: "Chưa nhận diện được thiết bị công nghệ trong ảnh",
        explanation:
          (typeof aiVision.data.nonTechReason === "string" && aiVision.data.nonTechReason.trim()) ||
          "Dạ ảnh này có vẻ không phải thiết bị công nghệ ạ! Anh/chị thử chụp rõ điện thoại, laptop, tai nghe, đồng hồ hay phụ kiện để S-Ant AI tìm mẫu tương tự giá tốt nhất tại CellphoneS nhé.",
        suggestedQueries: [
          "iPhone 18 Pro Max chính hãng",
          "Laptop mỏng nhẹ dưới 25 triệu",
          "Củ sạc nhanh GaN dưới 600K",
        ],
        detectedIntent: "Ảnh ngoài danh mục công nghệ",
        results: [],
        aiMode: aiVision.mode,
      };
    }

    // Nếu Vision tạm bận và khách không nhập từ khóa bổ sung -> KHÔNG bịa "điện thoại flagship"!
    if (aiVision.mode === "hybrid-fallback" && !(input.query || "").trim()) {
      return {
        mode: "visual" as const,
        isOffTopic: false,
        recognizedLabel: "AI nhận diện ảnh đang tạm bận",
        explanation:
          "Hệ thống phân tích hình ảnh đang tạm quá tải trong giây lát — anh/chị có thể nhập thêm 2–3 từ khóa ngắn (ví dụ: iPhone màu cam, laptop gaming, sạc nhanh 45W) hoặc thử bấm tìm lại ngay nhé!",
        suggestedQueries: [
          "Điện thoại pin trâu tầm 15 triệu",
          "Laptop học lập trình dưới 25 triệu",
          "Tai nghe chống ồn ANC",
        ],
        detectedIntent: "Chờ từ khóa bổ sung",
        results: [],
        aiMode: "hybrid-fallback" as const,
      };
    }

    const validCategories = new Set(["dien-thoai", "laptop", "may-tinh-bang", "am-thanh", "dong-ho", "phu-kien"]);
    const categoryHint =
      typeof aiVision.data?.categoryHint === "string" && validCategories.has(aiVision.data.categoryHint)
        ? aiVision.data.categoryHint
        : undefined;

    // Kết hợp cả từ khóa AI nhận diện lẫn gợi ý thêm của khách hàng!
    const queryUsed = [aiVision.data?.keywords, input.query].filter(Boolean).join(" ").trim();
    const ranked = semanticRankProducts(products, queryUsed, { categoryHint });
    if (ranked.isOffTopic) {
      return {
        mode: "visual" as const,
        isOffTopic: true,
        recognizedLabel: "Nội dung ngoài phạm vi sản phẩm công nghệ CellphoneS",
        explanation:
          "Dạ tính năng tìm kiếm hình ảnh chỉ hỗ trợ nhận diện thiết bị công nghệ đang bán tại CellphoneS (Điện thoại, Laptop, Tablet, Tai nghe, Đồng hồ, Phụ kiện). Anh/chị thử chọn ảnh sản phẩm công nghệ nhé!",
        suggestedQueries: [
          "Điện thoại pin trâu tầm 15 triệu",
          "Laptop mỏng nhẹ sinh viên dưới 25 triệu",
          "Củ sạc nhanh iPhone dưới 600K",
        ],
        detectedIntent: ranked.detectedIntent,
        results: [],
        aiMode: "guardrail" as const,
      };
    }

    const finalResults =
      ranked.results.length > 0
        ? ranked.results.slice(0, 6)
        : categoryHint
        ? products
            .filter((p) => p.categorySlug === categoryHint)
            .slice(0, 6)
            .map((p) => ({ product: p, score: 60, matchReason: p.highlights[0] || p.shortDescription }))
        : [];

    const isVisionFallback = aiVision.mode === "hybrid-fallback";
    return {
      mode: "visual" as const,
      isOffTopic: false,
      recognizedLabel:
        (typeof aiVision.data?.recognizedLabel === "string" && aiVision.data.recognizedLabel.trim()) ||
        (isVisionFallback
          ? "Gợi ý theo từ khóa bổ sung (AI ảnh tạm bận)"
          : "Thiết bị công nghệ nhận diện từ ảnh"),
      explanation:
        (typeof aiVision.data?.explanation === "string" && aiVision.data.explanation.trim()) ||
        (isVisionFallback
          ? "AI phân tích ảnh đang tạm bận nên hệ thống đã đối chiếu theo từ khóa mô tả bổ sung của anh/chị."
          : "Đã đối chiếu thiết bị trong ảnh với kho hàng CellphoneS để chọn ra những mẫu tương đồng & ưu đãi tốt nhất."),
      detectedIntent: ranked.detectedIntent,
      results: finalResults,
      aiMode: aiVision.mode,
    };
  }

  // B. Semantic Search bằng câu tiếng Việt tự nhiên
  const q = (input.query || "").trim();
  const ranked = semanticRankProducts(products, q);

  // Chặn câu hỏi lệch chủ đề / vô nghĩa trước khi gọi Gemini!
  if (ranked.isOffTopic) {
    return {
      mode: "semantic" as const,
      isOffTopic: true,
      recognizedLabel: "Nội dung ngoài phạm vi sản phẩm công nghệ CellphoneS",
      explanation:
        "Dạ thanh tìm kiếm thông minh chỉ chuyên tìm sản phẩm công nghệ tại **CellphoneS** (Điện thoại, Laptop, Tablet, Tai nghe, Đồng hồ, Phụ kiện). Anh/chị thử chọn 1 gợi ý hot bên dưới nhé!",
      suggestedQueries: [
        "Điện thoại pin trâu chụp đẹp tầm 15 triệu",
        "Laptop học lập trình dưới 25 triệu",
        "Củ sạc nhanh iPhone dưới 600K",
        "Tai nghe chống ồn chống nước",
      ],
      detectedIntent: ranked.detectedIntent,
      results: [],
      aiMode: "guardrail" as const,
    };
  }

  if (!ranked.hasRelevantMatch) {
    return {
      mode: "semantic" as const,
      isOffTopic: false,
      recognizedLabel: `Chưa tìm thấy sản phẩm phù hợp với "${q}"`,
      explanation:
        "Anh/chị thử rút gọn từ khóa hoặc chọn theo nhu cầu phổ biến bên dưới — tất cả sản phẩm CellphoneS đều hỗ trợ trả góp 0% và giao nhanh 2 giờ ạ!",
      suggestedQueries: [
        "Điện thoại dưới 15 triệu pin trâu",
        "iPhone 18 Pro Max",
        "Laptop sinh viên dưới 25 triệu",
        "Củ sạc nhanh 45W - 70W",
      ],
      detectedIntent: ranked.detectedIntent,
      results: [],
      aiMode: "hybrid-fallback" as const,
    };
  }

  interface SemanticRefineJson {
    isOffTopic?: boolean;
    intentSummary?: string;
    recommendedIds?: string[];
    tip?: string;
  }

  const aiSemantic = await generateGeminiJson<SemanticRefineJson>({
    systemPrompt: `Bạn là chuyên viên tìm kiếm & tư vấn mua sắm thông minh của CellphoneS.
Nếu câu tìm kiếm KHÔNG liên quan sản phẩm công nghệ (ví dụ hỏi code, nấu ăn, thời tiết, giải toán), đặt "isOffTopic": true và "recommendedIds": [].
Nếu hợp lệ: chọn tối đa 6 productId khớp nhất từ danh sách ứng viên và viết 1 câu "tip" ngắn gọn, tự nhiên nêu rõ mẫu hời nhất (Flash Sale/giá tốt/ưu đãi Smember/trả góp 0%). Không dùng markdown **.
Trả về JSON: { "isOffTopic": false, "intentSummary": "...", "recommendedIds": ["id1", ...], "tip": "..." }`,
    userPrompt: `Câu tìm kiếm của khách: "${q}"
Ứng viên kho hàng thật: ${JSON.stringify(
      ranked.results.map((r) => {
        const eff = getEffectivePrice(r.product);
        return {
          id: r.product.id,
          name: r.product.name,
          category: r.product.categoryName,
          effectivePrice: eff,
          originalPrice: r.product.originalPrice,
          isFlashSale: Boolean(r.product.isFlashSale),
          needTags: r.product.needTags,
          short: r.product.shortDescription,
        };
      })
    )}`,
  });

  if (aiSemantic.data?.isOffTopic === true) {
    return {
      mode: "semantic" as const,
      isOffTopic: true,
      recognizedLabel: "Nội dung ngoài phạm vi sản phẩm công nghệ",
      explanation:
        "Dạ CellphoneS chuyên tư vấn & tìm kiếm thiết bị công nghệ chính hãng. Anh/chị thử tìm theo nhu cầu sản phẩm công nghệ bên dưới nhé!",
      suggestedQueries: [
        "Điện thoại chụp ảnh đẹp tầm 15 triệu",
        "Laptop mỏng nhẹ cho sinh viên dưới 25 triệu",
        "Củ sạc nhanh iPhone dưới 600K",
      ],
      detectedIntent: "Ngoài phạm vi tìm kiếm sản phẩm",
      results: [],
      aiMode: aiSemantic.mode,
    };
  }

  const topPick = ranked.results[0]?.product;
  const topEff = topPick ? getEffectivePrice(topPick) : 0;
  const topSave = topPick ? Math.max(0, topPick.originalPrice - topEff) : 0;
  const fallbackTip = topPick
    ? `Nổi bật nhất là ${topPick.name.split("|")[0].trim()} (${formatVnd(topEff)}${topSave > 0 ? `, tiết kiệm ${formatVnd(topSave)}` : ""}) — hỗ trợ trả góp 0%, giảm thêm đến 3% cho Smember và giao nhanh 2 giờ.`
    : "Đã lọc các mẫu chính hãng giá tốt nhất đang có sẵn tại CellphoneS.";

  if (Array.isArray(aiSemantic.data?.recommendedIds) && aiSemantic.data.recommendedIds.length > 0) {
    const map = new Map<string, (typeof ranked.results)[number]>();
    for (const r of ranked.results) {
      map.set(r.product.id, r);
      map.set(r.product.slug, r);
    }
    const seen = new Set<string>();
    const ordered: (typeof ranked.results)[number][] = [];
    for (const rawKey of aiSemantic.data.recommendedIds) {
      const hit = map.get(String(rawKey).trim());
      if (hit && !seen.has(hit.product.id)) {
        seen.add(hit.product.id);
        ordered.push(hit);
        if (ordered.length >= 6) break;
      }
    }
    const finalResults = ordered.length > 0 ? ordered : ranked.results.slice(0, 6);
    return {
      mode: "semantic" as const,
      isOffTopic: false,
      recognizedLabel:
        typeof aiSemantic.data.intentSummary === "string" && aiSemantic.data.intentSummary.trim()
          ? aiSemantic.data.intentSummary.trim()
          : ranked.detectedIntent,
      explanation:
        typeof aiSemantic.data.tip === "string" && aiSemantic.data.tip.trim()
          ? aiSemantic.data.tip.trim()
          : fallbackTip,
      detectedIntent: ranked.detectedIntent,
      results: finalResults,
      aiMode: aiSemantic.mode,
    };
  }

  return {
    mode: "semantic" as const,
    isOffTopic: false,
    recognizedLabel: ranked.detectedIntent,
    explanation: fallbackTip,
    detectedIntent: ranked.detectedIntent,
    results: ranked.results.slice(0, 6),
    aiMode: "hybrid-fallback" as const,
  };
}
