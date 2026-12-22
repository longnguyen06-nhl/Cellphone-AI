import { getBrands, getCategories } from "@/lib/data-store";
import { formatVnd } from "@/lib/format";
import {
  hasTechAutoCatalogSignal,
  stripVietnamese,
  validateAutoCatalogInput,
} from "@/lib/ai/algorithms";
import { generateGeminiJson } from "@/lib/ai/gemini";

/**
 * AI SUITE #8: Admin AI Auto-Catalog & SEO Copywriter (Guardrail chặn đầu vào phi công nghệ!)
 */
export async function runAdminAutoCatalog(input: {
  rawInput: string;
  imageBase64?: string;
  imageMimeType?: string;
}) {
  const preCheck = validateAutoCatalogInput(input.rawInput, Boolean(input.imageBase64));
  if (!preCheck.valid) {
    return {
      rejected: true as const,
      error: preCheck.reason!,
      aiMode: "guardrail" as const,
    };
  }

  const [brands, categories] = await Promise.all([getBrands(), getCategories()]);
  const validBrandSlugs = new Set(brands.map((b) => b.slug));
  const validCategorySlugs = new Set(categories.map((c) => c.slug));

  const pickValid = (slug: string, set: Set<string>, fallback: string) =>
    set.has(slug) ? slug : fallback;
  const firstBrand = brands[0]?.slug || "apple";
  const firstCat = categories[0]?.slug || "dien-thoai";

  const resolveBrandSlug = (rawSlug: string, textHint: string): string => {
    const s = stripVietnamese(rawSlug);
    if (validBrandSlugs.has(s)) return s;
    const h = stripVietnamese(`${rawSlug} ${textHint}`);
    const wb = (pat: string) => new RegExp(`(?:^|[^a-z0-9])(?:${pat})(?=$|[^a-z0-9])`, "i").test(h);
    // Kiểm tra hãng phụ kiện / bên thứ 3 TRƯỚC Apple, và dùng word boundary để không dính "php" -> "hp"!
    if (wb("belkin")) return pickValid("belkin", validBrandSlugs, firstBrand);
    if (wb("logitech")) return pickValid("logitech", validBrandSlugs, firstBrand);
    if (wb("sigma")) return pickValid("sigma", validBrandSlugs, firstBrand);
    if (wb("halio")) return pickValid("halio", validBrandSlugs, firstBrand);
    if (wb("cuktech")) return pickValid("cuktech", validBrandSlugs, pickValid("anker", validBrandSlugs, firstBrand));
    if (wb("mophie")) return pickValid("mophie", validBrandSlugs, pickValid("anker", validBrandSlugs, firstBrand));
    if (wb("anker|ugreen|baseus")) return pickValid("anker", validBrandSlugs, firstBrand);
    if (wb("jbl")) return pickValid("jbl", validBrandSlugs, firstBrand);
    if (wb("sony|wh-1000|wf-1000")) return pickValid("sony", validBrandSlugs, firstBrand);
    if (wb("huawei")) return pickValid("huawei", validBrandSlugs, pickValid("garmin", validBrandSlugs, firstBrand));
    if (wb("amazfit")) return pickValid("amazfit", validBrandSlugs, pickValid("garmin", validBrandSlugs, firstBrand));
    if (wb("garmin")) return pickValid("garmin", validBrandSlugs, firstBrand);
    if (wb("apple|iphone|ipad|macbook|airpods")) return pickValid("apple", validBrandSlugs, firstBrand);
    if (wb("samsung|galaxy")) return pickValid("samsung", validBrandSlugs, firstBrand);
    if (wb("xiaomi|redmi|poco")) return pickValid("xiaomi", validBrandSlugs, firstBrand);
    if (wb("oppo|find x|reno")) return pickValid("oppo", validBrandSlugs, firstBrand);
    if (wb("dell")) return pickValid("dell", validBrandSlugs, pickValid("asus", validBrandSlugs, firstBrand));
    if (wb("lenovo|thinkpad|ideapad|legion|loq")) return pickValid("lenovo", validBrandSlugs, firstBrand);
    if (wb("asus|zenbook|vivobook|rog|tuf|msi|hp|acer")) return pickValid("asus", validBrandSlugs, firstBrand);
    return firstBrand;
  };

  const resolveCategorySlug = (rawSlug: string, textHint: string): string => {
    const s = stripVietnamese(rawSlug);
    if (validCategorySlugs.has(s)) return s;
    const h = stripVietnamese(`${rawSlug} ${textHint}`);
    const wb = (pat: string) => new RegExp(`(?:^|[^a-z0-9])(?:${pat})(?=$|[^a-z0-9])`, "i").test(h);
    if (wb("cu sac|de sac|sac khong day|sac nhanh|sac apple watch|pin du phong|sac du phong|sac gan|op lung|chuot|ban phim|phu kien|mat na|halio|cap sac")) {
      return pickValid("phu-kien", validCategorySlugs, firstCat);
    }
    if (wb("tai nghe|airpods|earbuds|headphone|loa|loa bluetooth|jbl|wh-1000|wf-1000")) {
      return pickValid("am-thanh", validCategorySlugs, firstCat);
    }
    if (wb("watch|dong ho|garmin|amazfit|lens|ong kinh")) {
      return pickValid("dong-ho", validCategorySlugs, firstCat);
    }
    if (wb("laptop|macbook|thinkpad|ideapad|zenbook|vivobook|legion|loq|rog|dell|ultrabook")) {
      return pickValid("laptop", validCategorySlugs, firstCat);
    }
    if (wb("ipad|galaxy tab|xiaomi pad|tablet|may tinh bang")) {
      return pickValid("may-tinh-bang", validCategorySlugs, firstCat);
    }
    return pickValid("dien-thoai", validCategorySlugs, firstCat);
  };

  interface CatalogAiJson {
    isValidTechProduct?: boolean;
    rejectionReason?: string;
    name: string;
    brandSlug: string;
    categorySlug: string;
    basePrice: number;
    originalPrice: number;
    storage: string;
    colorName: string;
    shortDescription: string;
    description: string;
    highlights: string[];
    needTags: string[];
    specs: Record<string, string>;
  }

  const aiRes = await generateGeminiJson<CatalogAiJson>({
    systemPrompt: `Bạn là Chuyên viên chuẩn hóa dữ liệu & SEO Copywriter của CellphoneS Việt Nam.
QUY TẮC BẮT BUỘC:
1. Nếu văn bản hoặc ảnh đầu vào KHÔNG phải sản phẩm công nghệ (ví dụ câu hỏi chat "bạn biết code không", đồ ăn, quần áo, xe máy, ảnh không phải thiết bị), đặt "isValidTechProduct": false và giải thích ngắn gọn trong "rejectionReason".
2. Tên sản phẩm chuẩn SEO CellphoneS: CHỈ gắn "| Chính hãng VN/A" cho brand "apple"; các hãng khác gắn "| Chính hãng".
3. brandSlug chỉ chọn trong: ${Array.from(validBrandSlugs).join(", ")}.
4. categorySlug chỉ chọn trong: ${Array.from(validCategorySlugs).join(", ")}.
5. needTags ưu tiên chọn từ bộ chuẩn CellphoneS: "Chơi game", "Chụp ảnh đẹp", "Pin trâu", "Văn phòng", "Sinh viên", "Điện thoại AI", "Điện thoại 5G", "Điện thoại gập", "Laptop AI", "Chống ồn ANC", "Phụ kiện sạc nhanh", "Phụ kiện Apple".
6. MỌI giá trị trong "specs" PHẢI là chuỗi string ngắn gọn phù hợp đúng categorySlug (KHÔNG điền màn hình/RAM cho củ sạc hay tai nghe!).
7. Viết shortDescription & description thuyết phục cao (USP nổi bật + lợi ích thực tế + quyền lợi CellphoneS: chính hãng VAT, bảo hành 12 tháng, 1 đổi 1 30 ngày, góp 0%, Smember, giao 2H).
Trả về JSON:
{
  "isValidTechProduct": true,
  "rejectionReason": "",
  "name": "...",
  "brandSlug": "...",
  "categorySlug": "...",
  "basePrice": 24990000,
  "originalPrice": 27990000,
  "storage": "...",
  "colorName": "...",
  "shortDescription": "...",
  "description": "...",
  "highlights": ["Thông số — Lợi ích thực tế 1", "Thông số — Lợi ích 2", "Thông số — Lợi ích 3"],
  "needTags": ["..."],
  "specs": { "Thông số 1": "Giá trị chuỗi" }
}`,
    userPrompt: `Dữ liệu đầu vào từ Admin: "${input.rawInput}"`,
    imageBase64: input.imageBase64,
    imageMimeType: input.imageMimeType,
  });

  if (aiRes.data?.isValidTechProduct === false) {
    return {
      rejected: true as const,
      error:
        (typeof aiRes.data.rejectionReason === "string" && aiRes.data.rejectionReason.trim()) ||
        "Đầu vào không phải sản phẩm công nghệ hợp lệ để đăng bán trên CellphoneS.",
      aiMode: aiRes.mode,
    };
  }

  if (aiRes.data?.name && typeof aiRes.data.name === "string" && aiRes.data.name.trim()) {
    const brandSlug = resolveBrandSlug(aiRes.data.brandSlug || "", `${aiRes.data.name} ${input.rawInput}`);
    const categorySlug = resolveCategorySlug(aiRes.data.categorySlug || "", `${aiRes.data.name} ${input.rawInput}`);
    const safePrice =
      typeof aiRes.data.basePrice === "number" && Number.isFinite(aiRes.data.basePrice) && aiRes.data.basePrice >= 50_000
        ? Math.round(aiRes.data.basePrice)
        : categorySlug === "phu-kien"
        ? 690_000
        : 18_990_000;
    const safeOrig =
      typeof aiRes.data.originalPrice === "number" &&
      Number.isFinite(aiRes.data.originalPrice) &&
      aiRes.data.originalPrice >= safePrice
        ? Math.round(aiRes.data.originalPrice)
        : Math.round((safePrice * 1.12) / 10_000) * 10_000;

    // Sanitize specs values strictly to string so computeFitScores/PDP NEVER crash!
    const cleanSpecs: Record<string, string> = {};
    if (aiRes.data.specs && typeof aiRes.data.specs === "object" && !Array.isArray(aiRes.data.specs)) {
      for (const [k, v] of Object.entries(aiRes.data.specs)) {
        if (k.trim() && v !== null && v !== undefined && typeof v !== "object") {
          cleanSpecs[k.trim()] = String(v).trim();
        }
      }
    }

    const normalizedName =
      brandSlug !== "apple"
        ? aiRes.data.name.trim().replace(/\s+VN\/A\b/gi, "")
        : aiRes.data.name.trim();

    return {
      rejected: false as const,
      draft: {
        name: normalizedName,
        brandSlug,
        categorySlug,
        basePrice: safePrice,
        originalPrice: safeOrig,
        storage: typeof aiRes.data.storage === "string" && aiRes.data.storage.trim() ? aiRes.data.storage.trim() : "Tiêu chuẩn",
        colorName: typeof aiRes.data.colorName === "string" && aiRes.data.colorName.trim() ? aiRes.data.colorName.trim() : "Đen",
        shortDescription:
          typeof aiRes.data.shortDescription === "string" && aiRes.data.shortDescription.trim()
            ? aiRes.data.shortDescription.trim()
            : `${aiRes.data.name} chính hãng bảo hành 12 tháng tại CellphoneS.`,
        description:
          typeof aiRes.data.description === "string" && aiRes.data.description.trim()
            ? aiRes.data.description.trim()
            : `${aiRes.data.name} chính hãng nguyên seal đầy đủ VAT, hỗ trợ trả góp 0%, giảm thêm Smember và giao nhanh 2 giờ tại CellphoneS.`,
        highlights: Array.isArray(aiRes.data.highlights)
          ? aiRes.data.highlights.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
          : [],
        needTags: Array.isArray(aiRes.data.needTags)
          ? aiRes.data.needTags.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
          : [],
        specs: cleanSpecs,
      },
      aiMode: aiRes.mode,
    };
  }

  // Fallback thông minh phân tích đúng category (từ chối đầu vào phi công nghệ ngay cả khi AI offline!)
  const raw = input.rawInput.trim();
  if (!raw) {
    return {
      rejected: true as const,
      error: "AI nhận diện ảnh đang tạm bận — vui lòng nhập thêm tên sản phẩm công nghệ để hệ thống chuẩn hóa chính xác.",
      aiMode: "hybrid-fallback" as const,
    };
  }
  if (!hasTechAutoCatalogSignal(raw)) {
    return {
      rejected: true as const,
      error:
        "Đầu vào chưa có dấu hiệu thiết bị công nghệ thuộc danh mục CellphoneS (Điện thoại, Laptop, Tablet, Âm thanh, Đồng hồ, Phụ kiện). Vui lòng nhập tên sản phẩm hoặc thông số kỹ thuật cụ thể.",
      aiMode: "hybrid-fallback" as const,
    };
  }

  const brandSlug = resolveBrandSlug("", raw);
  const categorySlug = resolveCategorySlug("", raw);
  const suffix = brandSlug === "apple" ? "Chính hãng VN/A" : "Chính hãng";
  const cleanTitleBase = raw.split(/[,.\n]/)[0].trim().slice(0, 65).trim();
  const title = /chính hãng/i.test(cleanTitleBase) ? cleanTitleBase : `${cleanTitleBase} | ${suffix}`;

  const defaultByCat: Record<
    string,
    { basePrice: number; origPrice: number; storage: string; color: string; tags: string[]; specs: Record<string, string>; desc: string }
  > = {
    "dien-thoai": {
      basePrice: 19_990_000,
      origPrice: 22_990_000,
      storage: "256GB",
      color: "Đen Titan",
      tags: ["Điện thoại AI", "Pin trâu", "Điện thoại 5G"],
      specs: { "Kích thước màn hình": "6.6 inches AMOLED 120Hz", Chipset: "Vi xử lý thế hệ mới tối ưu AI", "Dung lượng RAM": "12 GB", "Bộ nhớ trong": "256 GB", Pin: "5.000 mAh, Sạc nhanh 45W" },
      desc: `${cleanTitleBase} mang lại trải nghiệm màn hình 120Hz mượt mà, hiệu năng mạnh mẽ và thời lượng pin bền bỉ cả ngày. Mua tại CellphoneS nhận ngay cam kết hàng chính hãng VAT, bảo hành 12 tháng, 1 đổi 1 30 ngày, hỗ trợ trả góp 0%, thu cũ lên đời trợ giá và giao siêu tốc 2 giờ.`,
    },
    laptop: {
      basePrice: 22_990_000,
      origPrice: 25_990_000,
      storage: "16GB / 512GB",
      color: "Bạc",
      tags: ["Laptop AI", "Văn phòng", "Sinh viên"],
      specs: { "Kích thước màn hình": "14.0 inches OLED 120Hz", Chipset: "CPU thế hệ mới tối ưu đa nhiệm", "Dung lượng RAM": "16 GB", "Bộ nhớ trong": "512 GB SSD NVMe", Pin: "70Wh, Sạc nhanh USB-C 65W" },
      desc: `${cleanTitleBase} sở hữu thiết kế cơ động cao cấp cùng hiệu năng đa nhiệm vượt trội cho học tập, lập trình và công việc văn phòng. Tại CellphoneS, khách hàng được giảm thêm ưu đãi S-Student/Smember, hỗ trợ trả góp 0% và bảo hành chính hãng đầy đủ VAT.`,
    },
    "may-tinh-bang": {
      basePrice: 12_990_000,
      origPrice: 14_990_000,
      storage: "128GB WiFi",
      color: "Xám Không Gian",
      tags: ["Sinh viên", "Văn phòng"],
      specs: { "Kích thước màn hình": "11.0 inches sắc nét 120Hz", Chipset: "Vi xử lý đa nhiệm mượt mà", "Dung lượng RAM": "8 GB", "Bộ nhớ trong": "128 GB", Pin: "8.000 mAh dùng cả ngày" },
      desc: `${cleanTitleBase} là bạn đồng hành lý tưởng cho ghi chú học tập, làm việc di động và giải trí sắc nét. Hàng chính hãng nguyên seal tại CellphoneS, hỗ trợ trả góp 0% và giao nhanh 2 giờ.`,
    },
    "am-thanh": {
      basePrice: 3_490_000,
      origPrice: 4_290_000,
      storage: "Tiêu chuẩn",
      color: "Trắng",
      tags: ["Chống ồn ANC"],
      specs: { "Chống ồn": "Chống ồn chủ động ANC thế hệ mới", "Thời lượng pin": "30 giờ kèm hộp sạc", "Kết nối": "Bluetooth 5.4 đa thiết bị", "Kháng nước": "IP54 chống mồ hôi" },
      desc: `${cleanTitleBase} gây ấn tượng với chất âm chi tiết, chống ồn chủ động êm tai và thời lượng pin dài ngày. Mua chính hãng tại CellphoneS để hưởng bảo hành 12 tháng, ưu đãi Smember và giảm thêm khi mua kèm điện thoại/laptop.`,
    },
    "dong-ho": {
      basePrice: 5_990_000,
      origPrice: 6_990_000,
      storage: "44mm GPS",
      color: "Đen",
      tags: ["Pin trâu"],
      specs: { "Kích thước màn hình": "AMOLED sáng rõ ngoài trời", "Thời lượng pin": "Lên đến 14 ngày", "Tính năng": "GPS băng tần kép, đo nhịp tim & giấc ngủ", "Kháng nước": "5ATM bơi lội thoải mái" },
      desc: `${cleanTitleBase} kết hợp thiết kế thể thao sang trọng cùng cảm biến theo dõi sức khỏe chính xác và thời lượng pin vượt trội. Sản phẩm chính hãng tại CellphoneS, hỗ trợ trả góp 0% và giao nhanh 2 giờ.`,
    },
    "phu-kien": {
      basePrice: 650_000,
      origPrice: 890_000,
      storage: "Tiêu chuẩn",
      color: "Đen",
      tags: ["Phụ kiện sạc nhanh"],
      specs: { "Công suất": "45W USB-C PD/PPS công nghệ GaN", "Tương thích": "iPhone, Samsung, iPad, MacBook Air", "Bảo hành": "24 tháng chính hãng 1 đổi 1" },
      desc: `${cleanTitleBase} đảm bảo dòng điện ổn định, tản nhiệt mát và an toàn tuyệt đối cho pin thiết bị của bạn. Mua tại CellphoneS được bảo hành 1 đổi 1 dài hạn, giảm thêm khi mua kèm máy và giao siêu tốc 2 giờ.`,
    },
  };

  const preset = defaultByCat[categorySlug] || defaultByCat["dien-thoai"];

  return {
    rejected: false as const,
    draft: {
      name: title,
      brandSlug,
      categorySlug,
      basePrice: preset.basePrice,
      originalPrice: preset.origPrice,
      storage: preset.storage,
      colorName: preset.color,
      shortDescription: `${cleanTitleBase} chính hãng nguyên seal — tối ưu trải nghiệm thực tế, ưu đãi Smember & trả góp 0% tại CellphoneS.`,
      description: preset.desc,
      highlights: [
        `Chính hãng nguyên seal đầy đủ VAT, bảo hành chuẩn hãng & 1 đổi 1 30 ngày tại CellphoneS.`,
        `Hiệu năng & độ hoàn thiện tối ưu cho nhu cầu thực tế trong tầm giá ${formatVnd(preset.basePrice)}.`,
        `Hỗ trợ trả góp 0%, giảm thêm thành viên Smember và giao nhanh 2 giờ nội thành.`,
      ],
      needTags: preset.tags,
      specs: preset.specs,
    },
    aiMode: "hybrid-fallback" as const,
  };
}
