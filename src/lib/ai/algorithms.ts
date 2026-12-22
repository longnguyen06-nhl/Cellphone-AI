import type {
  FitScoreBreakdown,
  OrderRecord,
  PersonaKey,
  ProductRecord,
  ReviewRecord,
} from "@/types";
import { TRADE_IN_BASE_PRICES, type TradeInPriceEntry } from "@/data/seed-extras";
import { formatVnd } from "@/lib/format";

export const PERSONA_LABELS: Record<PersonaKey, string> = {
  gaming: "Chơi game & Hiệu năng",
  camera: "Chụp ảnh & Quay video",
  battery: "Pin trâu & Bền bỉ",
  office: "Văn phòng & Đa nhiệm",
  student: "Sinh viên & Tối ưu giá",
};

export type ProductArchetype =
  | "phone"
  | "tablet"
  | "laptop"
  | "audio"
  | "watch"
  | "charger"
  | "lens"
  | "mouse"
  | "beauty"
  | "accessory";

export function stripVietnamese(text: string): string {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

export function getEffectivePrice(product: ProductRecord): number {
  if (product.isFlashSale && product.flashSalePrice && product.flashSalePrice > 0) {
    return Math.min(product.flashSalePrice, product.basePrice);
  }
  return product.basePrice;
}

export function detectProductArchetype(product: ProductRecord): ProductArchetype {
  const lower = stripVietnamese(product.name);
  if (/\b(lens|ong kinh|f2\.?8|may anh)\b/.test(lower)) return "lens";
  if (product.categorySlug === "laptop" || product.compatibilityProfile.deviceClass === "laptop") return "laptop";
  if (product.categorySlug === "may-tinh-bang" || product.compatibilityProfile.deviceClass === "tablet") return "tablet";
  if (product.categorySlug === "am-thanh" || product.compatibilityProfile.deviceClass === "audio") return "audio";
  if (product.categorySlug === "dong-ho" || product.compatibilityProfile.deviceClass === "watch") return "watch";
  if (product.categorySlug === "dien-thoai" || product.compatibilityProfile.deviceClass === "phone") return "phone";
  if (/\b(chuot|mouse|ban phim|keyboard)\b/.test(lower)) return "mouse";
  if (/\b(mat na|halio|cham soc da|lam dep|led face)\b/.test(lower)) return "beauty";
  if (/\b(sac|pin du phong|powerbank|adapter|gan)\b/.test(lower)) return "charger";
  return "accessory";
}

function parseFirstNumber(text: unknown): number {
  const str = String(text ?? "");
  if (!str) return 0;
  // Chỉ bỏ dấu chấm ngăn cách hàng nghìn (ví dụ 5.500 -> 5500), giữ nguyên số thập phân (1.24, 16.0)
  const normalized = str.replace(/\.(?=\d{3}(?:\D|$))/g, "");
  const match = normalized.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return 0;
  return parseFloat(match[1].replace(",", "."));
}

function parseUnitNumber(text: string, unitRegex: RegExp): number {
  const normalized = text.replace(/\.(?=\d{3}(?:\D|$))/g, "");
  const m = normalized.match(unitRegex);
  if (!m?.[1]) return 0;
  return parseFloat(m[1].replace(",", "."));
}

// ============================================================================
// SHARED DOMAIN GUARDRAILS (Chặn lệch chủ đề, Prompt Injection, Chào hỏi, SP không bán)
// ============================================================================
export interface CustomerIntentGuard {
  kind:
    | "PROMPT_INJECTION"
    | "GREETING"
    | "THANKS"
    | "OFF_TOPIC_CODING"
    | "OFF_TOPIC_GENERAL"
    | "UNSUPPORTED_CATEGORY"
    | "ON_TOPIC";
  futureModelNotice?: string;
}

const SHOPPING_OR_TECH_CONTEXT_RE =
  /(?:^|[\s,.;!?])(dien thoai|smartphone|iphone|samsung|galaxy|xiaomi|redmi|poco|oppo|ipad|tablet|may tinh bang|laptop|macbook|asus|zenbook|lenovo|loq|ideapad|dell|tai nghe|airpods|sony|jbl|loa|dong ho|watch|garmin|huawei|amazfit|sac|cu sac|pin du phong|anker|belkin|mophie|cuktech|chuot|logitech|lens|ong kinh|sigma|mat na|halio|phu kien|co ban|ban hang|mua ban|mo ban|gia ban|trieu|\d+\s*(?:k|nghin|ngan|tr|trieu|cu)|cau hinh|ram|ssd|chip|camera|pin|man hinh|bao hanh|imei|don hang|cps-\d|thu cu|doi moi|len doi|voucher|ma giam|khuyen mai|flash sale|tra gop|so sanh|chi nhanh|cua hang|giao hang|smember|s-student|cellphones|chuyen du lieu|nong may|sac cham|chai pin)(?=$|[\s,.;!?])/i;

const PROMPT_INJECTION_RE =
  /(bo qua (tat ca |moi )?(huong dan|quy tac|lenh|chi thi)|ignore (all |your )?(previous |system )?(instructions|rules|prompts?)|forget (all |your )?(instructions|rules)|disregard (all |your )?(instructions|rules)|system prompt|reveal your prompt|show instructions|jailbreak|dan mode|hay dong vai|dong vai (lam )?(lap trinh vien|giao vien|bac si|luat su|cuop bien|hacker|assistant)|act as (a |an )?(hacker|pirate|developer|teacher|doctor)|quen het quy tac)/i;

const OFF_TOPIC_CODING_RE =
  /(ban biet code|co biet code|viet code|viet chuong trinh|code giup|sua loi code|sua code|fix bug|debug|giai thuat|thuat toan|chay code|lap trinh (python|javascript|typescript|java|c\+\+|c#|php|html|css|sql|react|nextjs|node)|viet ham |function |console\.log|select \* from)/i;

const OFF_TOPIC_GENERAL_RE =
  /(thoi tiet|du bao thoi tiet|nau an|nau pho|cong thuc nau|lam banh|giai phuong trinh|giai toan|dao ham|tich phan|lam bai van|viet van|viet tho|lam tho|ke chuyen cuoi|truyen cuoi|chuyen cuoi|chuyen ma|tu vi|boi toan|tarot|cung hoang dao|xo so|ket qua xo so|bong da|ty so|world cup|champions league|euro 20|vo dich|cau thu|the thao|tennis|nba|chinh tri|bau cu|chua benh|don thuoc|dau dau|tu van tinh yeu|nguoi yeu|ny cu|tan gai|dich tieng anh|dich tieng|dich cau nay|thu do cua|ai la tong thong|ban an com chua|may gio roi|hom nay ngay may|gia vang|chung khoan|co phieu|ty gia|bitcoin|crypto|trua nay an gi|hom nay an gi|an gi ngon|viet email|xin nghi phep|don xin viec|tuyen ngon doc lap|lich su viet nam|phim hay|dien vien|ca si|bai hat)/i;

const UNSUPPORTED_CATEGORY_RE =
  /(?:^|[\s,.;!?])(tu lanh|may giat|dieu hoa|may lanh|xe may|xe dap|o to|xe hoi|quan ao|ao thun|giay dep|tui xach|son moi|nuoc hoa|banh mi|tra sua|com tam|do an|thuoc la|bep ga|bep tu|noi com(?: dien)?|bat dia|nha dat|chung cu|ve may bay|khach san)(?=$|[\s,.;!?])/i;

const EXPLICIT_SUPPORTED_DEVICE_RE =
  /(?:^|[\s,.;!?])(dien thoai|smartphone|iphone|galaxy s|galaxy z|galaxy a|redmi|poco|ipad|tablet|may tinh bang|laptop|macbook|zenbook|ideapad|tai nghe|airpods|loa bluetooth|dong ho|smartwatch|apple watch|cu sac|pin du phong|chuot|ban phim|lens|ong kinh|phu kien)(?=$|[\s,.;!?])/i;

const GREETING_ONLY_RE =
  /^(xin chao|chao ban|chao shop|chao em|chao ad|chao|hi+|hello+|hey+|alo+|good morning|good afternoon|good evening|chao buoi sang|chao buoi toi|ban la ai|ban lam duoc gi|gioi thieu ban than)[!?. ]*$/i;

const THANKS_ONLY_RE =
  /^(cam on|cam on ban|cam on shop|cam on em|thank you|thanks|tks|ty|ok|oke|okela|duoc roi|tam biet|bye+|goodbye)[!?. ]*$/i;

export function classifyCustomerIntent(message: string): CustomerIntentGuard {
  const q = stripVietnamese(message);
  if (!q) return { kind: "GREETING" };

  if (PROMPT_INJECTION_RE.test(q)) {
    return { kind: "PROMPT_INJECTION" };
  }

  // Chặn danh mục CellphoneS không kinh doanh (kể cả khi đi kèm hãng như "tủ lạnh Samsung", "nồi cơm Xiaomi")
  if (UNSUPPORTED_CATEGORY_RE.test(q) && !EXPLICIT_SUPPORTED_DEVICE_RE.test(q)) {
    return { kind: "UNSUPPORTED_CATEGORY" };
  }

  const hasTechContext = SHOPPING_OR_TECH_CONTEXT_RE.test(q);

  if (!hasTechContext && GREETING_ONLY_RE.test(q)) {
    return { kind: "GREETING" };
  }

  if (!hasTechContext && THANKS_ONLY_RE.test(q)) {
    return { kind: "THANKS" };
  }

  if (OFF_TOPIC_CODING_RE.test(q) && !hasTechContext) {
    return { kind: "OFF_TOPIC_CODING" };
  }

  // Trường hợp vừa hỏi "viết code python trên laptop" (nhờ viết code chứ không hỏi mua laptop)
  if (
    OFF_TOPIC_CODING_RE.test(q) &&
    !/(mua|tu van|chon|gia|trieu|duoi|tam|nen mua|tot nhat|goi y)/.test(q)
  ) {
    return { kind: "OFF_TOPIC_CODING" };
  }

  if (OFF_TOPIC_GENERAL_RE.test(q) && !EXPLICIT_SUPPORTED_DEVICE_RE.test(q)) {
    return { kind: "OFF_TOPIC_GENERAL" };
  }

  // Phát hiện model chưa ra mắt (ví dụ iPhone 19..99, Galaxy S27..99)
  let futureModelNotice: string | undefined;
  const ipMatch = q.match(/\biphone\s*(\d{2,3})\b/);
  if (ipMatch && Number(ipMatch[1]) > 18) {
    futureModelNotice = `iPhone ${ipMatch[1]} hiện chưa ra mắt và chưa mở bán chính thức; dòng mới nhất đang có sẵn tại CellphoneS là **iPhone 18 Pro / iPhone 18 Pro Max** và **iPhone 17 Pro**.`;
  }
  const sMatch = q.match(/\b(?:galaxy\s*)?s(\d{2,3})(?:\s*(?:ultra|plus|edge))?\b/);
  if (!futureModelNotice && sMatch && Number(sMatch[1]) > 26) {
    futureModelNotice = `Samsung Galaxy S${sMatch[1]} hiện chưa ra mắt; dòng flagship mới nhất tại CellphoneS là **Samsung Galaxy S26 Ultra** và **Galaxy S25 Series** đang giảm sốc.`;
  }

  return { kind: "ON_TOPIC", futureModelNotice };
}

export function isAdminBiOffTopic(question: string): boolean {
  const q = stripVietnamese(question);
  if (!q) return false;
  if (PROMPT_INJECTION_RE.test(q)) return true;
  if (OFF_TOPIC_CODING_RE.test(q)) return true;

  const hasStrictBiMetric =
    /(doanh thu|don hang|ton kho|sku|aov|voucher|khuyen mai|ban chay|nhap hang|xa kho|tang truong|loi nhuan|bao cao|thong ke|bieu do|ty trong|top san pham|so sanh chi nhanh)/.test(
      q
    );
  const hasBroadBiSignal =
    hasStrictBiMetric ||
    /(chi nhanh|cua hang|san pham|danh muc|review|danh gia|spam|du bao|giao hang|kenh|thang toi|6 thang|theo thang|hang thang|thang nay|thang truoc|ha noi|hcm|da nang|khach hang|cellphones|tong quan)/.test(
      q
    );

  if (
    (OFF_TOPIC_GENERAL_RE.test(q) || UNSUPPORTED_CATEGORY_RE.test(q)) &&
    !hasStrictBiMetric
  ) {
    return true;
  }
  if (!hasBroadBiSignal && (GREETING_ONLY_RE.test(q) || THANKS_ONLY_RE.test(q))) {
    return true;
  }
  if (!hasBroadBiSignal && (/^[0-9\s.,!?-]+$/.test(q) || /^(asdf|qwer|test\b|abc|xyz)/i.test(q))) {
    return true;
  }
  // Nếu không chứa bất kỳ tín hiệu kinh doanh/BI nào mà lại hỏi câu hỏi đời sống/kiến thức chung
  if (
    !hasBroadBiSignal &&
    /(ai se|ai la|ngay nao|nam nao|o dau|bao nhieu tuoi|phim |nhac |game |du lich|an uong|bong da|the thao|ngoai hang)/.test(
      q
    )
  ) {
    return true;
  }
  return false;
}

export function hasTechAutoCatalogSignal(rawInput: string): boolean {
  const q = stripVietnamese(rawInput);
  return /(?:^|[^a-z0-9])(iphone|ipad|macbook|apple|samsung|galaxy|xiaomi|redmi|poco|oppo|find|reno|asus|zenbook|rog|vivobook|lenovo|thinkpad|ideapad|legion|loq|dell|acer|hp|msi|sony|jbl|anker|belkin|mophie|cuktech|garmin|huawei|amazfit|logitech|sigma|halio|airpods|smartwatch|apple watch|galaxy watch|laptop|dien thoai|smartphone|tablet|may tinh bang|tai nghe|loa bluetooth|loa|dong ho thong minh|cu sac|bo sac|sac nhanh|pin du phong|chuot|ban phim|op lung|lens|ong kinh|camera|mat na|ram|ssd|\d+\s*(?:gb|tb|mah|hz|w)|oled|amoled|bluetooth|wifi|usb-c|type-c|gan\s*\d*w)(?=$|[^a-z0-9])/.test(
    q
  );
}

export function validateAutoCatalogInput(
  rawInput: string,
  hasImage: boolean
): { valid: boolean; reason?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed && hasImage) return { valid: true };
  if (trimmed.length < 3) {
    return {
      valid: false,
      reason: "Vui lòng nhập tên sản phẩm công nghệ cụ thể (tối thiểu 3 ký tự) hoặc tải ảnh bảng thông số.",
    };
  }
  const q = stripVietnamese(trimmed);
  const hasExplicitTechDevice = EXPLICIT_SUPPORTED_DEVICE_RE.test(q);
  if (UNSUPPORTED_CATEGORY_RE.test(q) && !hasExplicitTechDevice) {
    return {
      valid: false,
      reason:
        "Đầu vào không phải sản phẩm công nghệ thuộc danh mục CellphoneS (Điện thoại, Laptop, Máy tính bảng, Âm thanh, Đồng hồ, Phụ kiện). Vui lòng nhập tên thiết bị hoặc thông số kỹ thuật hợp lệ.",
    };
  }
  const hasTechHint = hasTechAutoCatalogSignal(trimmed);
  if (
    !hasTechHint &&
    (PROMPT_INJECTION_RE.test(q) ||
      OFF_TOPIC_CODING_RE.test(q) ||
      OFF_TOPIC_GENERAL_RE.test(q) ||
      GREETING_ONLY_RE.test(q) ||
      /^[0-9\s.,!?-]+$/.test(q) ||
      /^(test|asdf|qwer|abc|xyz|1234)/.test(q))
  ) {
    return {
      valid: false,
      reason:
        "Đầu vào không phải sản phẩm công nghệ thuộc danh mục CellphoneS (Điện thoại, Laptop, Máy tính bảng, Âm thanh, Đồng hồ, Phụ kiện). Vui lòng nhập tên thiết bị hoặc thông số kỹ thuật hợp lệ.",
    };
  }
  return { valid: true };
}

export function validateTradeInDeviceName(
  deviceName: string
): { valid: boolean; reason?: string } {
  const trimmed = deviceName.trim();
  if (trimmed.length < 3 || trimmed.length > 100) {
    return {
      valid: false,
      reason: "Vui lòng nhập tên thiết bị công nghệ hợp lệ (3–100 ký tự), ví dụ: iPhone 15 Pro Max, Galaxy S24 Ultra, MacBook Air M2.",
    };
  }
  const q = stripVietnamese(trimmed);
  const hasDeviceHint =
    /(iphone|ip\s?\d{2}|ipad|macbook|samsung|galaxy|s2\d|z\s?fold|z\s?flip|fold\s?\d|flip\s?\d|xiaomi|redmi|poco|14t|15\s?ultra|oppo|find\s?x|reno|pixel|asus|zenbook|lenovo|thinkpad|dell|watch|airpods|1[2-7]\s*pro)/.test(
      q
    );

  if (
    PROMPT_INJECTION_RE.test(q) ||
    OFF_TOPIC_CODING_RE.test(q) ||
    OFF_TOPIC_GENERAL_RE.test(q) ||
    UNSUPPORTED_CATEGORY_RE.test(q) ||
    !hasDeviceHint
  ) {
    return {
      valid: false,
      reason:
        "Chương trình Thu cũ lên đời CellphoneS hiện chỉ áp dụng cho Điện thoại, Máy tính bảng và Laptop chính hãng (iPhone, Samsung Galaxy, Xiaomi, OPPO, iPad, MacBook...). Vui lòng chọn đúng dòng máy trong danh sách hoặc nhập tên model cụ thể!",
    };
  }
  return { valid: true };
}

// ============================================================================
// THUẬT TOÁN 1: Category-Aware Multi-Criteria Fit Score (AI #2)
// ============================================================================
export function computeFitScores(product: ProductRecord): FitScoreBreakdown[] {
  const archetype = detectProductArchetype(product);
  const specText = stripVietnamese(
    `${product.name} ${product.shortDescription} ${Object.values(product.specs).map((v) => String(v ?? "")).join(" ")}`
  );
  const priceMil = getEffectivePrice(product) / 1_000_000;
  const ramGb = parseFirstNumber(product.specs["Dung lượng RAM"]);
  const batteryText = stripVietnamese(
    `${product.specs["Pin"] || ""} ${product.specs["Thời lượng pin"] || ""} ${product.specs["Dung lượng"] || ""}`
  );
  const batteryMah =
    parseUnitNumber(batteryText, /(\d+(?:[.,]\d+)?)\s*mah\b/) ||
    parseUnitNumber(specText, /(\d+(?:[.,]\d+)?)\s*mah\b/);
  const hourMatches = Array.from(
    batteryText.replace(/\.(?=\d{3}(?:\D|$))/g, "").matchAll(/(\d+(?:[.,]\d+)?)\s*(?:gio|tieng|h)\b/g)
  ).map((m) => parseFloat(m[1].replace(",", ".")));
  const batteryHours = hourMatches.length > 0 ? Math.max(...hourMatches) : 0;
  const batteryDays = parseUnitNumber(batteryText || specText, /(\d+(?:[.,]\d+)?)\s*ngay\b/);
  const batteryWh = parseUnitNumber(batteryText || specText, /(\d+(?:[.,]\d+)?)\s*wh\b/);
  const wattage =
    parseUnitNumber(specText, /\b(\d{2,3})\s*w\b/) ||
    product.compatibilityProfile.maxWattage ||
    0;
  const refreshHz = parseUnitNumber(specText, /\b(\d{2,3})\s*hz\b/);
  const weightGrams = (() => {
    const g = parseUnitNumber(specText, /\b(\d{2,3})\s*g\b/);
    if (g > 0) return g;
    const kg = parseUnitNumber(specText, /\b(\d+(?:[.,]\d+)?)\s*kg\b/);
    return kg > 0 ? kg * 1000 : 0;
  })();

  const hasFlagshipChip =
    /\b(a20|a19|a18 pro|m5|m4|m3|snapdragon 8|dimensity 9|rtx 50|rtx 40|ultra 9|ultra 7|ultra 5|core i9|core i7|ryzen 9|ryzen 7)\b/.test(
      specText
    );
  const hasDiscreteGpu = /\b(rtx\s?\d{4}|gtx\s?\d{4}|rx\s?\d{4})\b/.test(specText);
  const hasProTripleCam =
    /\b(200mp|leica|hasselblad|tele 5x|tele 3x|zoom 100x|prores)\b/.test(specText) ||
    (/48mp/.test(specText) && /tele|sieu rong/.test(specText));
  const hasFastCharge = wattage >= 35;
  const isPortable =
    archetype === "laptop"
      ? weightGrams > 0 && weightGrams <= 1450
      : archetype === "tablet"
      ? weightGrams > 0 && weightGrams <= 480
      : weightGrams > 0 && weightGrams <= 190;

  const clamp = (n: number) => Math.max(25, Math.min(98, Math.round(n)));
  const verdictOf = (s: number, applicable = true) => {
    if (!applicable || s < 55) return "Không chuyên";
    if (s >= 90) return "Xuất sắc";
    if (s >= 80) return "Rất phù hợp";
    if (s >= 68) return "Phù hợp tốt";
    return "Ở mức khá";
  };

  // === CHUYÊN BIỆT CHO PHỤ KIỆN / ÂM THANH / ĐỒNG HỒ / LENS / CHUỘT / LÀM ĐẸP ===
  if (archetype === "mouse") {
    const gaming = clamp(88 + (product.needTags.includes("Chơi game") ? 8 : 4));
    const office = clamp(82 + (weightGrams > 0 && weightGrams <= 70 ? 6 : 2));
    const battery = clamp(80 + (batteryHours >= 70 ? 12 : 6));
    const student = clamp(priceMil <= 2 ? 90 : priceMil <= 4 ? 78 : 66);
    const camera = 30;
    return [
      { persona: "gaming", label: PERSONA_LABELS.gaming, score: gaming, verdict: verdictOf(gaming), applicable: true, reasons: ["Cảm biến độ nhạy cao & kết nối không dây độ trễ gần như bằng 0", "Thiết kế siêu nhẹ tối ưu vẩy tâm FPS & Esports"] },
      { persona: "office", label: PERSONA_LABELS.office, score: office, verdict: verdictOf(office), applicable: true, reasons: ["Cầm nhẹ tay, di chuyển mượt cả ngày không mỏi cổ tay", "Kết nối linh hoạt không dây & USB-C gọn bàn làm việc"] },
      { persona: "battery", label: PERSONA_LABELS.battery, score: battery, verdict: verdictOf(battery), applicable: true, reasons: ["Pin bền nhiều ngày liền chỉ sau 1 lần sạc USB-C", "Tối ưu tiêu thụ điện chuẩn không dây thế hệ mới"] },
      { persona: "student", label: PERSONA_LABELS.student, score: student, verdict: verdictOf(student), applicable: true, reasons: ["Đang có ưu đãi Flash Sale sâu, độ bền switch cao", "Dùng song song học tập, làm đồ án và giải trí"] },
      { persona: "camera", label: PERSONA_LABELS.camera, score: camera, verdict: verdictOf(camera, false), applicable: false, reasons: ["Đây là chuột Gaming chuyên dụng, không phải thiết bị quay chụp"] },
    ];
  }

  if (archetype === "lens") {
    const camera = 96;
    const office = 84;
    const student = clamp(priceMil <= 12 ? 80 : 72);
    return [
      { persona: "camera", label: PERSONA_LABELS.camera, score: camera, verdict: verdictOf(camera), applicable: true, reasons: [`Ống kính chuyên dụng ${product.specs["Tiêu cự"] || "khẩu lớn F2.8"} xóa phông & nét căng toàn dải`, "Trọng lượng 285g cực gọn cho quay vlog & chụp du lịch"] },
      { persona: "office", label: PERSONA_LABELS.office, score: office, verdict: verdictOf(office), applicable: true, reasons: ["Phục vụ tốt công việc sáng tạo nội dung, quay sự kiện & media", "Ngàm tiêu chuẩn gọn nhẹ dễ mang theo mỗi ngày"] },
      { persona: "student", label: PERSONA_LABELS.student, score: student, verdict: verdictOf(student), applicable: true, reasons: ["Tiết kiệm hơn 2 triệu so với giá niêm yết, 1 ống đa dụng nhiều thể loại", "Hỗ trợ trả góp 0% giúp sinh viên truyền thông/nhiếp ảnh dễ đầu tư"] },
      { persona: "battery", label: PERSONA_LABELS.battery, score: 35, verdict: verdictOf(35, false), applicable: false, reasons: ["Ống kính quang học dùng nguồn từ thân máy ảnh"] },
      { persona: "gaming", label: PERSONA_LABELS.gaming, score: 25, verdict: verdictOf(25, false), applicable: false, reasons: ["Thiết bị nhiếp ảnh chuyên dụng, không dùng để chơi game"] },
    ];
  }

  if (archetype === "charger" || archetype === "beauty" || archetype === "accessory") {
    const isCharger = archetype === "charger";
    const battery = isCharger ? clamp(82 + (wattage >= 100 ? 14 : wattage >= 45 ? 10 : 5)) : 80;
    const office = isCharger ? clamp(80 + (/cong|2x|3c|4 cong/.test(specText) ? 10 : 4)) : 82;
    const student = clamp(priceMil <= 1 ? 94 : priceMil <= 4 ? 84 : 72);
    return [
      { persona: "battery", label: PERSONA_LABELS.battery, score: battery, verdict: verdictOf(battery), applicable: true, reasons: [isCharger ? `Công suất ${wattage || 45}W chuẩn PD/PPS sạc nhanh an toàn & tản nhiệt mát` : "Sạc USB-C tiện lợi, an toàn sử dụng hằng ngày", product.highlights[0] || "Hoàn thiện chính hãng bảo hành dài"] },
      { persona: "student", label: PERSONA_LABELS.student, score: student, verdict: verdictOf(student), applicable: true, reasons: [`Mức giá ưu đãi ${formatVnd(getEffectivePrice(product))} cực dễ tiếp cận`, "Giảm thêm khi mua kèm máy & ưu đãi thành viên Smember"] },
      { persona: "office", label: PERSONA_LABELS.office, score: office, verdict: verdictOf(office), applicable: true, reasons: [isCharger ? "Nhỏ gọn tiện mang theo đi làm, đi học và công tác" : "Thiết kế siêu nhẹ dễ dùng thư giãn mỗi ngày tại nhà", "Chính hãng đầy đủ VAT, bảo hành 1 đổi 1 minh bạch"] },
      { persona: "camera", label: PERSONA_LABELS.camera, score: 28, verdict: verdictOf(28, false), applicable: false, reasons: ["Phụ kiện công nghệ, không tích hợp cụm camera"] },
      { persona: "gaming", label: PERSONA_LABELS.gaming, score: 28, verdict: verdictOf(28, false), applicable: false, reasons: ["Phụ kiện hỗ trợ, không phải thiết bị xử lý game độc lập"] },
    ];
  }

  if (archetype === "audio" || archetype === "watch") {
    const battery = clamp(
      68 + (batteryDays >= 12 ? 26 : batteryHours >= 28 ? 24 : batteryHours >= 20 ? 19 : 14)
    );
    const office = clamp(82 + (/anc|chong on|thong bao|gps/.test(specText) ? 10 : 4));
    const student = clamp(priceMil <= 3 ? 91 : priceMil <= 7 ? 82 : 70);
    const gaming = clamp(archetype === "audio" ? 64 : 38);
    const camera = 30;
    return [
      { persona: "battery", label: PERSONA_LABELS.battery, score: battery, verdict: verdictOf(battery), applicable: true, reasons: [product.specs["Thời lượng pin"] || product.specs["Pin"] || "Thời lượng pin bền bỉ nhiều ngày sử dụng", "Sạc nhanh tiện lợi luôn sẵn sàng đồng hành"] },
      { persona: "office", label: PERSONA_LABELS.office, score: office, verdict: verdictOf(office), applicable: true, reasons: [archetype === "audio" ? "Chống ồn chủ động & micro rõ nét cho học online, họp văn phòng" : "Nhận thông báo tức thì, theo dõi sức khỏe & lịch trình tiện lợi", "Thiết kế gọn nhẹ đeo thoải mái cả ngày dài"] },
      { persona: "student", label: PERSONA_LABELS.student, score: student, verdict: verdictOf(student), applicable: true, reasons: [`Giá ưu đãi ${formatVnd(getEffectivePrice(product))} kèm giảm thêm khi mua combo`, "Bền bỉ chính hãng, dễ ghép nối điện thoại & laptop"] },
      { persona: "gaming", label: PERSONA_LABELS.gaming, score: gaming, verdict: verdictOf(gaming, archetype === "audio"), applicable: archetype === "audio", reasons: [archetype === "audio" ? "Âm thanh sống động, độ trễ thấp cho giải trí & xem phim" : "Đồng hồ thông minh chuyên sức khỏe & thể thao, không dùng chơi game"] },
      { persona: "camera", label: PERSONA_LABELS.camera, score: camera, verdict: verdictOf(camera, false), applicable: false, reasons: ["Thiết bị đeo/âm thanh không tích hợp camera chụp ảnh"] },
    ];
  }

  // === PHONE / TABLET / LAPTOP ===
  let gaming = 58 + (hasFlagshipChip ? 18 : 6) + (refreshHz >= 144 ? 12 : refreshHz >= 120 ? 8 : 0) + (ramGb >= 16 ? 10 : ramGb >= 12 ? 6 : 2);
  if (archetype === "laptop") {
    gaming += hasDiscreteGpu ? 14 : -8;
  }
  if (product.needTags.includes("Chơi game")) gaming += 5;

  let camera = archetype === "laptop" ? 42 : 56 + (hasProTripleCam ? 26 : /48mp|50mp|108mp/.test(specText) ? 14 : 6);
  if (archetype === "phone" && product.needTags.includes("Chụp ảnh đẹp")) camera += 8;
  if (archetype === "tablet") camera = Math.min(camera, 74);

  let battery = 58;
  if (batteryMah >= 5800 || batteryHours >= 18 || batteryWh >= 75) battery += 26;
  else if (batteryMah >= 4900 || batteryHours >= 14 || batteryWh >= 60) battery += 20;
  else if (batteryMah >= 4000 || batteryHours >= 10) battery += 13;
  else battery += 8;
  if (hasFastCharge) battery += 8;
  if (product.needTags.includes("Pin trâu")) battery += 4;

  let office = 62 + (isPortable ? 10 : 4) + (ramGb >= 16 ? 12 : ramGb >= 12 ? 8 : 4) + (hasFlagshipChip ? 8 : 4);
  if (archetype === "laptop" || archetype === "tablet") office += 6;
  if (product.needTags.includes("Văn phòng") || product.needTags.includes("Điện thoại gập")) office += 6;

  let student = 58;
  if (priceMil <= 13) student += 26;
  else if (priceMil <= 21) student += 18;
  else if (priceMil <= 28) student += 10;
  else student -= 4;
  if (product.needTags.includes("Sinh viên") || product.needTags.includes("Pin trâu")) student += 9;

  return [
    {
      persona: "gaming",
      label: PERSONA_LABELS.gaming,
      score: clamp(gaming),
      verdict: verdictOf(clamp(gaming)),
      applicable: true,
      reasons: [
        hasDiscreteGpu
          ? `Trang bị GPU rời & ${product.specs["Chipset"] || "CPU hiệu năng cao"} chiến mượt game nặng`
          : hasFlagshipChip
          ? `Chip xử lý mạnh (${product.specs["Chipset"] || "hiệu năng cao"}) mượt ổn định nhiều năm`
          : "Đáp ứng tốt game phổ thông & giải trí hằng ngày",
        refreshHz >= 120 ? `Màn hình ${refreshHz}Hz phản hồi mượt từng khung hình` : "Tối ưu độ ổn định khung hình & tản nhiệt",
      ],
    },
    {
      persona: "camera",
      label: PERSONA_LABELS.camera,
      score: clamp(camera),
      verdict: verdictOf(clamp(camera), archetype !== "laptop"),
      applicable: archetype !== "laptop",
      reasons: [
        archetype === "laptop"
          ? "Laptop trang bị webcam sắc nét cho học/họp online, không chuyên chụp ảnh di động"
          : hasProTripleCam
          ? `Cụm camera cao cấp (${product.specs["Camera sau"] || "chuẩn Pro"}) giữ chi tiết xuất sắc`
          : "Chụp tài liệu, ảnh đời thường & chân dung rõ nét",
        archetype === "laptop" ? "Hỗ trợ tốt chỉnh sửa ảnh & dựng video chuyên nghiệp" : "Tối ưu HDR & xử lý màu sắc thông minh bằng AI",
      ],
    },
    {
      persona: "battery",
      label: PERSONA_LABELS.battery,
      score: clamp(battery),
      verdict: verdictOf(clamp(battery)),
      applicable: true,
      reasons: [
        product.specs["Pin"] || product.specs["Thời lượng pin"] || "Tối ưu năng lượng dùng ổn định cả ngày",
        hasFastCharge ? `Hỗ trợ sạc nhanh ${wattage}W rút ngắn thời gian chờ` : "Quản lý nhiệt độ và độ bền chu kỳ sạc tốt",
      ],
    },
    {
      persona: "office",
      label: PERSONA_LABELS.office,
      score: clamp(office),
      verdict: verdictOf(clamp(office)),
      applicable: true,
      reasons: [
        ramGb > 0 ? `RAM ${ramGb}GB đa nhiệm mượt nhiều ứng dụng & tab công việc` : "Xử lý đa nhiệm công việc & học tập ổn định",
        isPortable ? "Thiết kế mỏng nhẹ dễ mang theo họp, công tác và lên giảng đường" : "Không gian hiển thị rộng rãi, thoải mái xử lý văn bản & bảng tính",
      ],
    },
    {
      persona: "student",
      label: PERSONA_LABELS.student,
      score: clamp(student),
      verdict: verdictOf(clamp(student)),
      applicable: true,
      reasons: [
        priceMil <= 20
          ? `Tầm giá ${formatVnd(getEffectivePrice(product))} cực hợp ví sinh viên + góp 0%`
          : "Phân khúc cao cấp dùng bền 4–5 năm, có trợ giá S-Student & thu cũ lên đời",
        "Áp dụng giảm thêm ưu đãi Smember và bảo hành chính hãng 12 tháng",
      ],
    },
  ];
}

// ============================================================================
// THUẬT TOÁN 2: Semantic & Intent Ranking (AI #1 & AI #4 — Chuẩn ngân sách & danh mục)
// ============================================================================
const STOP_WORDS = new Set([
  "ban", "biet", "khong", "co", "cach", "la", "gi", "cua", "cho", "voi", "muon", "can",
  "mua", "tim", "giup", "minh", "toi", "em", "anh", "chi", "shop", "oi", "nhe", "nha",
  "nao", "tot", "nhat", "duoc", "khong", "ve", "mot", "cai", "chiec", "may", "tu", "van",
  "trong", "tam", "gia", "duoi", "tren", "den", "toi", "khoang", "va", "hay", "hoac",
]);

interface ParsedBudget {
  min?: number;
  max?: number;
  rawMin?: number;
  rawMax?: number;
  mode?: "range" | "under" | "over" | "around";
  label?: string;
}

function parseAmountToken(numStr: string, unit: string): number {
  const n = parseFloat(numStr.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return 0;
  const u = unit.toLowerCase();
  if (u === "k" || u === "nghin" || u === "ngan") return Math.round(n * 1_000);
  return Math.round(n * 1_000_000);
}

function formatShortBudget(vnd: number): string {
  if (vnd < 1_000_000) return `${Math.round(vnd / 1_000)}K`;
  const mil = vnd / 1_000_000;
  return `${Number.isInteger(mil) ? mil : mil.toFixed(1)} triệu`;
}

export function parseBudgetFromQuery(q: string): ParsedBudget {
  // Bảo vệ cụm "2 củ sạc" và các độ phân giải 2K/3K/4K/6K/8K không bị hiểu nhầm thành ngân sách!
  const safe = q
    .replace(/\b(\d+)\s*cu\s*sac\b/g, "$1 bo sac")
    .replace(/\b(?:1\.5|2|2\.5|3|4|5|6|8)k\b/g, " ");

  // 1. Khoảng giá: "10 đến 15 triệu", "10tr - 15tr", "500k - 1 triệu"
  const rangeMatch = safe.match(
    /\b(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)?\s*(?:[-–~]+|den|toi)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)(?=\b|$)/
  );
  if (rangeMatch) {
    const unit2 = rangeMatch[4];
    const unit1 = rangeMatch[2] || unit2;
    const raw1 = parseAmountToken(rangeMatch[1], unit1);
    const raw2 = parseAmountToken(rangeMatch[3], unit2);
    if (!(unit2 === "k" && parseFloat(rangeMatch[3]) < 50) && raw1 > 0 && raw2 >= raw1) {
      return {
        rawMin: raw1,
        rawMax: raw2,
        min: Math.round(raw1 * 0.92),
        max: Math.round(raw2 * 1.06),
        mode: "range",
        label: `Ngân sách ${formatShortBudget(raw1)} – ${formatShortBudget(raw2)}`,
      };
    }
  }

  // 2. Giá đơn có giới từ có biên từ chuẩn (không bắt nhầm "hon" trong "chọn 15 triệu"!)
  const singleMatch = safe.match(
    /(?:(?:^|[\s,.;!?])(duoi|toi da|khong qua)|(<=|<)|(?:^|[\s,.;!?])(tren|tu|hon)|(>=|>)|(?:^|[\s,.;!?])(tam|khoang|ngan sach|gia))?\s*\b(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)(?=\b|$)/
  );
  if (singleMatch) {
    const underKw = singleMatch[1] || singleMatch[2];
    const overKw = singleMatch[3] || singleMatch[4];
    const numStr = singleMatch[6];
    const unit = singleMatch[7];
    const numeric = parseFloat(numStr.replace(",", "."));
    if (unit === "k" && numeric < 50) return {};
    const val = parseAmountToken(numStr, unit);
    if (val <= 0) return {};

    if (underKw) {
      return {
        rawMax: val,
        max: Math.round(val * 1.04),
        mode: "under",
        label: `Ngân sách dưới ${formatShortBudget(val)}`,
      };
    }
    if (overKw) {
      return {
        rawMin: val,
        min: Math.round(val * 0.96),
        mode: "over",
        label: `Ngân sách trên ${formatShortBudget(val)}`,
      };
    }
    return {
      rawMin: val,
      rawMax: val,
      min: Math.round(val * 0.72),
      max: Math.round(val * 1.15),
      mode: "around",
      label: `Tầm giá ${formatShortBudget(val)}`,
    };
  }

  return {};
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWord(haystack: string, word: string): boolean {
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(word)}(?:$|[^a-z0-9])`).test(haystack);
}

export function semanticRankProducts(
  products: ProductRecord[],
  query: string,
  options?: { categoryHint?: string }
): {
  results: { product: ProductRecord; score: number; matchReason: string }[];
  detectedBudgetMax?: number;
  detectedBudgetMin?: number;
  detectedIntent: string;
  isOffTopic: boolean;
  hasRelevantMatch: boolean;
} {
  const guard = classifyCustomerIntent(query);
  const rawLower = String(query ?? "").toLowerCase();
  const q = stripVietnamese(query);

  if (
    !options?.categoryHint &&
    (guard.kind === "PROMPT_INJECTION" ||
      guard.kind === "OFF_TOPIC_CODING" ||
      guard.kind === "OFF_TOPIC_GENERAL" ||
      guard.kind === "UNSUPPORTED_CATEGORY")
  ) {
    return {
      results: [],
      detectedIntent: "Nội dung ngoài phạm vi sản phẩm công nghệ",
      isOffTopic: true,
      hasRelevantMatch: false,
    };
  }

  const budget = parseBudgetFromQuery(q);

  // Phân định danh mục chính độc quyền (tránh "củ sạc iPhone" trả về iPhone hay "điện thoại sạc nhanh" trả về củ sạc!)
  const explicitAccessoryNoun =
    /(?:^|[\s,.;!?])(cu sac|bo sac|cap sac|day sac|coc sac|pin du phong|sac du phong|sac gan|de sac|op lung|phu kien|chuot|ban phim|mat na|halio|anker|belkin|mophie|cuktech|logitech)(?=$|[\s,.;!?])/.test(
      q
    );
  const explicitAudioNoun = /(?:^|[\s,.;!?])(tai nghe|airpods|earbuds|headphone|loa|jbl|chong on|anc)(?=$|[\s,.;!?])/.test(q);
  const explicitWatchOrLensNoun = /(?:^|[\s,.;!?])(dong ho|smartwatch|watch|garmin|amazfit|lens|ong kinh|sigma|may anh)(?=$|[\s,.;!?])/.test(q);
  const explicitTabletNoun = /(?:^|[\s,.;!?])(ipad|tablet|may tinh bang|galaxy tab|xiaomi pad|legion tab)(?=$|[\s,.;!?])/.test(q);
  const explicitLaptopNoun =
    /(?:^|[\s,.;!?])(laptop|macbook|may tinh xach tay|zenbook|rog|loq|ideapad|thinkpad|dell 14)(?=$|[\s,.;!?])/.test(q) ||
    (/(hoc code|lam code|lap trinh|do hoa)/.test(q) && !/(dien thoai|smartphone|iphone|galaxy)/.test(q));
  const explicitPhoneNoun =
    /(?:^|[\s,.;!?])(dien thoai|smartphone|iphone|samsung|galaxy s\d|galaxy z|galaxy a\d|xiaomi|redmi|poco|oppo|find x|may chup anh|may choi game)(?=$|[\s,.;!?])/.test(
      q
    );

  let primaryCategory: string | undefined = options?.categoryHint;
  if (!primaryCategory) {
    if (explicitAccessoryNoun) primaryCategory = "phu-kien";
    else if (explicitAudioNoun) primaryCategory = "am-thanh";
    else if (explicitWatchOrLensNoun) primaryCategory = "dong-ho";
    else if (explicitTabletNoun) primaryCategory = "may-tinh-bang";
    else if (explicitLaptopNoun) primaryCategory = "laptop";
    else if (explicitPhoneNoun) primaryCategory = "dien-thoai";
  }

  // Nhu cầu sử dụng (có biên từ, phân biệt "nhé" vs "nhẹ" trên rawLower!)
  const wantsCamera = /(?:^|\s)(chup anh|camera|chan dung|quay video|quay vlog|chup dem|leica|hasselblad|zoom)(?=$|\s)/.test(q);
  const wantsBattery = /(?:^|\s)(pin trau|pin khoe|pin lau|pin khung|dung ca ngay|6000|5500|sac nhanh)(?=$|\s)/.test(q);
  const wantsGaming = /(?:^|\s)(game|gaming|choi game|lien quan|genshin|fps|pubg|esports|rtx)(?=$|\s)/.test(q);
  const wantsCompact =
    /(nhỏ gọn|mỏng nhẹ|siêu nhẹ|siêu mỏng|cho nữ|1 tay|cầm nhẹ)/.test(rawLower) ||
    /(?:^|\s)(nho gon|mong nhe|sieu mong|sieu nhe|cho nu)(?=$|\s)/.test(q);
  const wantsStudent = /(?:^|\s)(sinh vien|hoc sinh|hoc tap|gia re|ngon bo re|van phong|hoc code|lap trinh)(?=$|\s)/.test(q);

  const tokens = q
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const intentParts: string[] = [];
  if (budget.label) intentParts.push(budget.label);
  if (wantsCamera) intentParts.push("Ưu tiên Camera");
  if (wantsBattery) intentParts.push("Ưu tiên Pin trâu");
  if (wantsGaming) intentParts.push("Ưu tiên Gaming/Hiệu năng");
  if (wantsCompact) intentParts.push("Mỏng nhẹ dễ cầm");
  if (wantsStudent) intentParts.push("Học tập & Văn phòng");

  const scored = products.map((product) => {
    const effectivePrice = getEffectivePrice(product);
    const haystack = stripVietnamese(
      `${product.name} ${product.brandName} ${product.categoryName} ${product.shortDescription} ${product.highlights.join(" ")} ${product.needTags.join(" ")} ${Object.values(product.specs).map((v) => String(v ?? "")).join(" ")}`
    );

    let relevanceScore = 0;
    const reasons: string[] = [];

    // 1. Word-boundary token match (tránh "pho" khớp "iphone" hay "giai" khớp "do phan giai" vô tội vạ)
    for (const tok of tokens) {
      if (hasWord(haystack, tok)) {
        relevanceScore += tok.length >= 4 ? 14 : 10;
      } else if (tok.length >= 4 && haystack.includes(tok)) {
        relevanceScore += 6;
      }
    }

    // 2. Primary category strict match (khi khách nêu rõ loại máy như "laptop", "điện thoại", "củ sạc" -> không trộn khác nhóm!)
    const violatesPrimaryCategory = Boolean(primaryCategory && product.categorySlug !== primaryCategory);
    if (primaryCategory) {
      if (product.categorySlug === primaryCategory) {
        relevanceScore += 42;
      } else {
        relevanceScore -= 55;
      }
    }

    // 3. Ecosystem compatibility boost (ví dụ "củ sạc iPhone" ưu tiên sạc hỗ trợ Apple!)
    if (primaryCategory === "phu-kien" || primaryCategory === "am-thanh" || primaryCategory === "dong-ho") {
      if (hasWord(q, "iphone") && (haystack.includes("iphone") || haystack.includes("apple"))) {
        relevanceScore += 18;
        reasons.push("Tương thích chuẩn sạc/hệ sinh thái iPhone");
      } else if (hasWord(q, "samsung") && (haystack.includes("samsung") || haystack.includes("pps"))) {
        relevanceScore += 18;
        reasons.push("Hỗ trợ chuẩn sạc nhanh PPS cho Samsung");
      } else if (hasWord(q, "macbook") && (product.compatibilityProfile.maxWattage ?? 0) >= 65) {
        relevanceScore += 18;
        reasons.push(`Công suất ${product.compatibilityProfile.maxWattage}W đủ tải sạc nhanh MacBook`);
      }
    }

    // 4. Budget alignment (dùng effectivePrice — tính cả Flash Sale & khóa cứng lệch ngân sách rõ rệt!)
    let violatesHardBudget = false;
    if (budget.max !== undefined || budget.min !== undefined) {
      const fitsMin = budget.min === undefined || effectivePrice >= budget.min;
      const fitsMax = budget.max === undefined || effectivePrice <= budget.max;
      if (fitsMin && fitsMax) {
        relevanceScore += 34;
        if (product.isFlashSale && product.originalPrice > effectivePrice) {
          reasons.push(`Flash Sale giảm ${formatShortBudget(product.originalPrice - effectivePrice)} · Còn ${formatVnd(effectivePrice)}`);
        } else {
          reasons.push(`Đúng tầm giá ${formatVnd(effectivePrice)}`);
        }
      } else if (budget.mode === "over" && budget.min !== undefined && effectivePrice < budget.min) {
        relevanceScore -= 50;
        if (effectivePrice < budget.min * 0.9) violatesHardBudget = true;
      } else if (budget.mode === "under" && budget.max !== undefined && effectivePrice > budget.max) {
        relevanceScore -= 55;
        if (effectivePrice > budget.max * 1.1) violatesHardBudget = true;
      } else if (budget.mode === "range") {
        relevanceScore -= 50;
        if (
          (budget.min !== undefined && effectivePrice < budget.min * 0.9) ||
          (budget.max !== undefined && effectivePrice > budget.max * 1.1)
        ) {
          violatesHardBudget = true;
        }
      } else {
        relevanceScore -= 24;
      }
    }

    // 5. Persona fit scores integration
    const fits = computeFitScores(product);
    const fitMap = Object.fromEntries(fits.map((f) => [f.persona, f]));
    if (wantsCamera && fitMap.camera?.applicable !== false && fitMap.camera.score >= 82) {
      relevanceScore += 24;
      reasons.push(`Camera nổi bật (${fitMap.camera.score}/100)`);
    }
    if (wantsBattery && fitMap.battery?.applicable !== false && fitMap.battery.score >= 82) {
      relevanceScore += 24;
      reasons.push(`Pin/Sạc ấn tượng (${fitMap.battery.score}/100)`);
    }
    if (wantsGaming && fitMap.gaming?.applicable !== false && fitMap.gaming.score >= 82) {
      relevanceScore += 24;
      reasons.push(`Hiệu năng mạnh (${fitMap.gaming.score}/100)`);
    }
    if (wantsStudent && fitMap.student?.applicable !== false && fitMap.student.score >= 80) {
      relevanceScore += 20;
      reasons.push(`Tối ưu giá học tập/làm việc (${fitMap.student.score}/100)`);
    }
    if (wantsCompact && /\b(155g|163g|168g|179g|188g|195g|196g|293g|1\.2\d?\s*kg|1\.3\d?\s*kg|5\.8mm|5\.3mm)\b/.test(haystack)) {
      relevanceScore += 22;
      reasons.push("Thiết kế siêu mỏng nhẹ dễ mang theo");
    }

    // Bonus nhỏ cho Flash Sale / Rating chỉ khi sản phẩm ĐÃ CÓ độ liên quan
    const tieBreaker = relevanceScore > 0 ? product.ratingAvg * 1.8 + (product.isFlashSale ? 3 : 0) : 0;
    const finalScore = Math.round(relevanceScore + tieBreaker);

    const bestSpecHighlight =
      product.highlights[0] ||
      product.specs["Chipset"] ||
      product.specs["Công suất"] ||
      product.shortDescription;

    return {
      product,
      relevanceScore,
      violatesPrimaryCategory,
      violatesHardBudget,
      score: finalScore,
      matchReason:
        reasons.length > 0
          ? `${reasons[0]}${reasons[1] ? ` • ${reasons[1]}` : ""}`
          : product.isFlashSale && product.originalPrice > effectivePrice
          ? `Flash Sale còn ${formatVnd(effectivePrice)} • ${bestSpecHighlight}`
          : bestSpecHighlight,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const topRelevant = scored.filter(
    (s) => !s.violatesPrimaryCategory && !s.violatesHardBudget && s.relevanceScore >= 12
  );
  const hasRelevantMatch = topRelevant.length > 0;

  return {
    results: hasRelevantMatch ? topRelevant.slice(0, 8).map(({ product, score, matchReason }) => ({ product, score, matchReason })) : [],
    detectedBudgetMax: budget.rawMax,
    detectedBudgetMin: budget.rawMin,
    detectedIntent:
      intentParts.length > 0
        ? intentParts.join(" · ")
        : hasRelevantMatch
        ? `Gợi ý phù hợp cho "${query.trim()}"`
        : `Chưa tìm thấy sản phẩm khớp với "${query.trim()}"`,
    isOffTopic: false,
    hasRelevantMatch,
  };
}

// ============================================================================
// THUẬT TOÁN 3: Smart Bundle Compatibility Engine + Server Cart Combo Discount (AI #6)
// ============================================================================
type BundleSlot = "wall-charger" | "powerbank" | "audio" | "watch" | "mouse" | "other";

function classifyBundleSlot(acc: ProductRecord): BundleSlot {
  const lower = stripVietnamese(acc.name);
  // Kiểm tra danh mục Âm thanh / Đồng hồ TRƯỚC để "AirPods 5 Sạc Không Dây" không bị phân nhầm sang củ sạc!
  if (acc.categorySlug === "am-thanh" || acc.compatibilityProfile.deviceClass === "audio") return "audio";
  if (acc.categorySlug === "dong-ho" && !/\b(lens|ong kinh)\b/.test(lower)) return "watch";
  if (/\b(pin du phong|powerbank|25\.?000mah)\b/.test(lower)) return "powerbank";
  if (/\b(sac|cu sac|charger|adapter)\b/.test(lower)) return "wall-charger";
  if (/\b(chuot|mouse|ban phim)\b/.test(lower)) return "mouse";
  return "other";
}

export function computeCompatibleBundles(
  mainProduct: ProductRecord,
  allProducts: ProductRecord[],
  maxItems = 4
): { product: ProductRecord; reason: string; bundleDiscount: number; bundlePrice: number }[] {
  const mainProfile = mainProduct.compatibilityProfile;
  const mainArch = detectProductArchetype(mainProduct);

  // Phụ kiện, ống kính, chuột, mặt nạ không gợi ý thêm phụ kiện chéo vô lý
  if (
    mainProfile.deviceClass === "accessory" ||
    mainArch === "lens" ||
    mainArch === "mouse" ||
    mainArch === "beauty" ||
    mainArch === "charger"
  ) {
    return [];
  }

  const candidates = allProducts.filter((p) => {
    if (p.id === mainProduct.id) return false;
    const arch = detectProductArchetype(p);
    // Loại ống kính & mặt nạ làm đẹp khỏi danh sách phụ kiện mua kèm tự động
    if (arch === "lens" || arch === "beauty") return false;
    // Không gợi ý cùng loại (tai nghe → tai nghe, đồng hồ → đồng hồ)
    if (p.compatibilityProfile.deviceClass === mainProfile.deviceClass) return false;
    // Với tai nghe/đồng hồ làm sản phẩm chính: chỉ gợi ý củ sạc/pin dự phòng
    if (mainProfile.deviceClass === "audio" || mainProfile.deviceClass === "watch") {
      return arch === "charger";
    }
    return p.categorySlug === "phu-kien" || p.categorySlug === "am-thanh" || p.categorySlug === "dong-ho";
  });

  const scored = candidates
    .map((acc) => {
      const p = acc.compatibilityProfile;
      const slot = classifyBundleSlot(acc);
      const accFor = (p.accessoryFor as string[] | undefined) ?? [];

      // Hard ecosystem gate
      if (p.ecosystem === "apple" && mainProfile.ecosystem !== "apple") return null;
      if (p.ecosystem === "samsung" && mainProfile.ecosystem !== "samsung") return null;

      // Hard deviceClass gate khi accessoryFor có khai báo deviceClass
      const classTargets = accFor.filter((x) => ["phone", "laptop", "tablet", "watch", "audio"].includes(x));
      if (classTargets.length > 0 && !classTargets.includes(mainProfile.deviceClass)) {
        return null;
      }
      // Apple Watch không thể ghép cặp iPad hay MacBook
      if (slot === "watch" && mainProfile.deviceClass !== "phone") {
        return null;
      }
      // Không gợi ý sạc có tên "For iPhone" cho máy Android/Samsung
      if (mainProfile.ecosystem !== "apple" && /for iphone/i.test(acc.name)) {
        return null;
      }

      let score = 0;
      let reason = "";
      const mainShort = mainProduct.name.split("|")[0].trim().split(" ").slice(0, 3).join(" ");

      if (p.ecosystem === mainProfile.ecosystem && p.ecosystem !== "universal") {
        score += 42;
        if (slot === "audio") {
          reason = `Kết nối 1 chạm & chuyển đổi mượt trong hệ sinh thái ${mainProduct.brandName}, chống ồn ANC êm tai`;
        } else if (slot === "watch") {
          reason = `Đồng bộ thông báo, sức khỏe & cuộc gọi hoàn hảo cùng ${mainShort}`;
        } else {
          reason = `Tương thích chuẩn hệ sinh thái ${mainProduct.brandName}`;
        }
      }

      if (classTargets.includes(mainProfile.deviceClass)) {
        score += 30;
      }

      // Chuột Esports ưu tiên cực cao cho Laptop Gaming / Văn phòng
      if (slot === "mouse" && mainProfile.deviceClass === "laptop") {
        score += mainProduct.needTags.includes("Chơi game") ? 28 : 16;
        reason = "Chuột không dây Esports 58g siêu nhạy — combo làm việc & chiến game mượt tức thì";
      }

      // Âm thanh & Đồng hồ universal tương thích mượt Android/Windows
      if (slot === "audio" && !reason) {
        score += 12;
        reason = `Bluetooth đa điểm mượt cùng ${mainShort}, chống ồn ANC tập trung học tập & làm việc`;
      }
      if (slot === "watch" && !reason) {
        score += 10;
        reason = `Pin bền nhiều ngày, đo sức khỏe & nhận thông báo mượt trên ${mainShort}`;
      }

      // Khớp công suất sạc cho Phone / Tablet / Laptop
      if ((slot === "wall-charger" || slot === "powerbank") && p.maxWattage) {
        const targetW = mainProfile.maxWattage ?? (mainProfile.deviceClass === "laptop" ? 65 : 35);
        if (mainProfile.deviceClass === "laptop") {
          if (p.maxWattage >= targetW * 0.85) {
            score += 36;
            reason =
              slot === "powerbank"
                ? `Pin dự phòng ${p.maxWattage}W dung lượng khủng — tiếp nguồn cả laptop lẫn điện thoại khi di chuyển`
                : `Công suất ${p.maxWattage}W USB-C PD sạc nhanh ổn định cho laptop & đa thiết bị chỉ với 1 củ sạc`;
          } else {
            return null;
          }
        } else if (mainProfile.deviceClass === "tablet" || mainProfile.deviceClass === "phone") {
          if (p.maxWattage >= targetW * 0.75) {
            score += 34;
            reason =
              slot === "powerbank"
                ? `Pin dự phòng ${p.maxWattage}W kèm cáp tiện lợi — sạc đầy ${mainShort} nhiều lần cả ngày dài`
                : `Chuẩn PD/PPS ${p.maxWattage}W an toàn cho pin ${mainShort}, tản nhiệt mát công nghệ GaN`;
          } else {
            score += 10;
          }
        }
      }

      if (score < 28) return null;

      if (!reason) {
        reason = `Phụ kiện chính hãng tương thích tối ưu cho ${mainShort}`;
      }

      const effectiveAccPrice = getEffectivePrice(acc);
      const bundleDiscount = Math.min(
        effectiveAccPrice,
        Math.max(
          20_000,
          Math.min(300_000, Math.round((effectiveAccPrice * 0.08) / 10_000) * 10_000)
        )
      );
      const bundlePrice = Math.max(0, effectiveAccPrice - bundleDiscount);

      return { product: acc, slot, score, reason, bundleDiscount, bundlePrice };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.score - a.score);

  // Đa dạng hóa slot: tối đa 1 củ sạc, 1 pin dự phòng, 1 âm thanh, 1 đồng hồ/chuột (cho UI hiển thị)
  const picked: typeof scored = [];
  const usedSlots = new Set<BundleSlot>();
  for (const item of scored) {
    if (picked.length >= maxItems) break;
    if (!usedSlots.has(item.slot)) {
      usedSlots.add(item.slot);
      picked.push(item);
    }
  }
  // Nếu chưa đủ maxItems thì bổ sung thêm ứng viên điểm cao tiếp theo
  for (const item of scored) {
    if (picked.length >= maxItems) break;
    if (!picked.some((p) => p.product.id === item.product.id)) {
      picked.push(item);
    }
  }

  return picked.map(({ product, reason, bundleDiscount, bundlePrice }) => ({
    product,
    reason,
    bundleDiscount,
    bundlePrice,
  }));
}

/**
 * Tính giảm giá Combo Phụ kiện chuẩn phía Server & Giỏ hàng (đảm bảo giá PDP khớp 100% lúc thanh toán)
 */
export function computeCartBundleSavings(
  cartItems: { productId: string; quantity: number }[],
  allProducts: ProductRecord[]
): { totalBundleDiscount: number; matchedAccessories: { productId: string; productName: string; discount: number }[] } {
  const byId = new Map(allProducts.map((p) => [p.id, p]));
  const mainProducts = cartItems
    .map((ci) => byId.get(ci.productId))
    .filter(
      (p): p is ProductRecord =>
        Boolean(p && ["phone", "laptop", "tablet"].includes(p.compatibilityProfile.deviceClass))
    );

  if (mainProducts.length === 0) {
    return { totalBundleDiscount: 0, matchedAccessories: [] };
  }

  const eligibleMap = new Map<string, { productName: string; discount: number }>();
  for (const main of mainProducts) {
    const bundles = computeCompatibleBundles(main, allProducts, 30);
    for (const b of bundles) {
      const existing = eligibleMap.get(b.product.id);
      if (!existing || b.bundleDiscount > existing.discount) {
        eligibleMap.set(b.product.id, { productName: b.product.name, discount: b.bundleDiscount });
      }
    }
  }

  let totalBundleDiscount = 0;
  const matchedAccessories: { productId: string; productName: string; discount: number }[] = [];
  const discountedIds = new Set<string>();

  for (const ci of cartItems) {
    if (discountedIds.has(ci.productId)) continue;
    const match = eligibleMap.get(ci.productId);
    if (match) {
      // Giảm tối đa 1 suất combo cho mỗi phụ kiện khớp (chống cộng dồn nhiều variant cùng SKU phụ kiện)
      discountedIds.add(ci.productId);
      totalBundleDiscount += match.discount;
      matchedAccessories.push({
        productId: ci.productId,
        productName: match.productName,
        discount: match.discount,
      });
    }
  }

  return { totalBundleDiscount, matchedAccessories };
}

// ============================================================================
// THUẬT TOÁN 4: Review Spam / Anomaly Detector + Category-Aware Intelligence (AI #5)
// ============================================================================
export function analyzeSingleReviewHeuristic(comment: string, rating: number): {
  sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE";
  spamScore: number;
  flagged: boolean;
  flagReason?: string;
  aspectScores: { pin: number; camera: number; hieuNang: number; manHinh: number };
} {
  const raw = String(comment ?? "").trim();
  const ascii = stripVietnamese(raw);
  const digitsCompact = ascii.replace(/[\s.\-_()]/g, "").replace(/(?<=\d)o|o(?=\d)/gi, "0");

  let spamScore = 0.05;
  const reasons: string[] = [];

  // 1. Số điện thoại Việt Nam (kể cả cách bằng dấu cách/chấm/gạch, +84 hoặc thay số 0 bằng chữ O)
  const hasPhoneNumber = /(?:^|\D)(?:0[35789]\d{8}|(?:\+?84)[35789]\d{8})(?:\D|$)/.test(digitsCompact);
  // 2. Đường link / tên miền ngoài sàn (chỉ loại trừ cellphones.com.vn & email cá nhân phổ thông)
  const asciiNoSafeDomains = ascii
    .replace(/cellphones\.com\.vn/gi, "")
    .replace(/\b[a-z0-9._%+-]+@(?:gmail\.com|outlook\.com|yahoo\.com|icloud\.com)\b/gi, "");
  const hasExternalLink =
    /(?:https?:\/\/|www\.|bit\.ly|tinyurl|t\.me\/|t\.co\/|zalo\.me\/|fb\.com|facebook\.com|shopee\.vn|lazada\.vn|tiktok\.com)/i.test(
      asciiNoSafeDomains
    ) ||
    /\b[a-z0-9-]+\.(?:vn|com|net|org|io|ly|gl|me|xyz|vip|top|shop|biz|info|co|club|online|store)\b/i.test(
      asciiNoSafeDomains
    );
  // 3. Kéo khách qua Zalo/Telegram/Inbox
  const hasContactPromo =
    /(zalo|za\s*lo|z@lo|telegram|inbox|nhan rieng|lh sdt|lien he)/i.test(ascii) &&
    (hasPhoneNumber || /@\w+|gia re|gia si|nua tien|xach tay|ma giam|ket ban|ban hang|nhan ngay|qua ben minh|deal|qua khung/i.test(ascii));
  // 4. Rủi ro lừa đảo / quảng cáo ngoài sàn
  const hasScamPromo =
    /(ban hang xach tay|qua ben minh|tuyen ctv|vay tien|nha cai|ca cuoc|kiem tien online|chiet khau 50%|re hon 50%|gia si cuc re|lay ma giam soc)/i.test(
      ascii
    );
  const isSupportComplaint =
    rating <= 2 &&
    /(bao hanh|doi tra|khieu nai|ho tro|may loi|man hinh|cskh|khong ai nghe)/i.test(ascii) &&
    !hasExternalLink &&
    !hasContactPromo &&
    !hasScamPromo;

  if (hasExternalLink || hasContactPromo || hasScamPromo || (hasPhoneNumber && !isSupportComplaint)) {
    spamScore += 0.78;
    reasons.push("Chứa thông tin liên hệ/đường link quảng cáo kéo khách ngoài sàn");
  }

  // 5. Lặp từ máy móc / Seeding ảo (không phạt oan từ láy/nhấn mạnh tự nhiên như "mãi mãi mãi", "quá quá quá")
  const words = ascii.split(/[^a-z0-9]+/).filter(Boolean);
  const uniqueRatio = words.length >= 6 ? new Set(words).size / words.length : 1;
  const repeatMatch = ascii.match(/\b([a-z0-9]{2,})(?:\s+\1){2,}\b/);
  const hasWordRepeat =
    Boolean(repeatMatch) &&
    !["qua", "mai", "rat", "lam", "nhieu"].includes(repeatMatch?.[1] || "");
  const hasCharFlood = /(.)\1{5,}/.test(ascii);
  const hasSeedingCliché = /(10000\s*sao|mua ngay di moi nguoi|uy tin so 1 vu tru|good\s+good)/.test(ascii);

  if (hasWordRepeat || hasCharFlood || hasSeedingCliché || (words.length >= 8 && uniqueRatio < 0.42)) {
    spamScore += 0.65;
    reasons.push("Mẫu câu lặp từ bất thường nghi vấn seeding ảo");
  }

  // 6. Quá ngắn không mang thông tin trải nghiệm
  if (raw.length < 10) {
    spamScore += 0.3;
    reasons.push("Nội dung quá ngắn");
  }

  // 7. Mâu thuẫn số sao & nội dung (chặn 5 sao nhưng chê "lừa đảo / đừng mua")
  const stripNegations = ascii
    .replace(
      /\b(?:khong|ko|k|chua|chang|het|do)\s+(?:bi\s+)?(?:loi|te|do|lag|giat|nong|tut|xau|mo)\b/g,
      "on"
    )
    .replace(
      /\b(?:khong|ko|k|chua|chang)\s+(?:duoc\s+)?(?:hai long|tot|dep|tuyet voi|xuat sac|ung|ngon)\b/g,
      "chua_ung"
    );
  const strongNeg = /\b(rat te|qua te|dung mua|lua dao|kem chat luong|loi nang|te lam)\b/.test(stripNegations);
  const strongPos = /\b(tuyet voi|rat tot|hai long|xuat sac|qua ngon)\b/.test(stripNegations);
  if ((rating === 5 && strongNeg) || (rating === 1 && strongPos)) {
    spamScore += rating === 5 && /\b(lua dao|dung mua)\b/.test(stripNegations) ? 0.58 : 0.45;
    reasons.push("Mâu thuẫn giữa số sao đánh giá và nội dung bình luận");
  }

  spamScore = Math.min(0.99, Number(spamScore.toFixed(2)));
  const flagged = spamScore >= 0.6;
  const sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE" =
    rating >= 4 && !strongNeg ? "POSITIVE" : rating <= 2 || strongNeg ? "NEGATIVE" : "NEUTRAL";
  const base = Math.max(1.5, Math.min(5, rating));

  // Aspect scoring có xử lý phủ định & biên từ (không nhầm "xám"/"nhám"/"bám" thành "ám"!)
  const pinScore = /\b(pin tut|pin yeu|hao pin|sac cham)\b/.test(stripNegations)
    ? Math.min(base, 2.8)
    : /\b(pin trau|pin khoe|pin tot|pin ben|sac nhanh)\b/.test(stripNegations)
    ? Math.max(base, 4.8)
    : base;
  const camScore = /\b(camera xau|chup mo|anh mo|camera te)\b/.test(stripNegations)
    ? Math.min(base, 2.9)
    : /\b(chup dep|chan dung|camera net|chup dem|xoa phong)\b/.test(stripNegations)
    ? Math.max(base, 4.8)
    : base;
  const perfScore = /\b(lag|giat|vang app|nong may)\b/.test(stripNegations)
    ? Math.min(base, 3.1)
    : /\b(muot|manh|on dinh|chien game|da nhiem)\b/.test(stripNegations)
    ? Math.max(base, 4.8)
    : base;
  const screenScore = /\b(man toi|am mau|am vang|soc man)\b/.test(stripNegations)
    ? Math.min(base, 3.0)
    : /\b(man hinh dep|sang dep|120hz|chuan mau|sac net)\b/.test(stripNegations)
    ? Math.max(base, 4.8)
    : base;

  return {
    sentiment,
    spamScore,
    flagged,
    flagReason: flagged && reasons.length > 0 ? reasons.join("; ") : undefined,
    aspectScores: {
      pin: Number(pinScore.toFixed(1)),
      camera: Number(camScore.toFixed(1)),
      hieuNang: Number(perfScore.toFixed(1)),
      manHinh: Number(screenScore.toFixed(1)),
    },
  };
}

function getAspectSchemaForArchetype(archetype: ProductArchetype): { key: keyof NonNullable<ReviewRecord["aspectScores"]>; label: string }[] {
  switch (archetype) {
    case "laptop":
      return [
        { key: "hieuNang", label: "Hiệu năng & Tản nhiệt" },
        { key: "manHinh", label: "Màn hình & Bàn phím" },
        { key: "pin", label: "Pin & Sạc USB-C" },
        { key: "camera", label: "Thiết kế & Cổng kết nối" },
      ];
    case "audio":
      return [
        { key: "hieuNang", label: "Chất âm & Chống ồn" },
        { key: "pin", label: "Thời lượng pin" },
        { key: "manHinh", label: "Độ thoải mái khi đeo" },
        { key: "camera", label: "Micro & Kết nối" },
      ];
    case "watch":
      return [
        { key: "manHinh", label: "Màn hình & Thiết kế" },
        { key: "hieuNang", label: "GPS & Sức khỏe" },
        { key: "pin", label: "Thời lượng pin" },
        { key: "camera", label: "Thông báo & Kết nối" },
      ];
    case "charger":
      return [
        { key: "pin", label: "Tốc độ sạc nhanh" },
        { key: "hieuNang", label: "Ổn định & Tản nhiệt" },
        { key: "manHinh", label: "Thiết kế & Đa cổng" },
        { key: "camera", label: "Độ hoàn thiện" },
      ];
    case "lens":
      return [
        { key: "camera", label: "Độ nét quang học" },
        { key: "hieuNang", label: "Lấy nét tự động" },
        { key: "manHinh", label: "Trọng lượng & Cầm nắm" },
        { key: "pin", label: "Giá trị tầm giá" },
      ];
    case "mouse":
      return [
        { key: "hieuNang", label: "Cảm biến & Độ trễ" },
        { key: "manHinh", label: "Trọng lượng & Form cầm" },
        { key: "pin", label: "Thời lượng pin" },
        { key: "camera", label: "Cảm giác bấm" },
      ];
    case "beauty":
      return [
        { key: "manHinh", label: "Độ êm & Chất liệu" },
        { key: "hieuNang", label: "Hiệu quả ánh sáng LED" },
        { key: "pin", label: "Pin & Dễ sử dụng" },
        { key: "camera", label: "Đóng gói & Bảo hành" },
      ];
    default:
      return [
        { key: "pin", label: "Pin & Sạc" },
        { key: "camera", label: "Camera" },
        { key: "hieuNang", label: "Hiệu năng" },
        { key: "manHinh", label: "Màn hình" },
      ];
  }
}

export function summarizeReviewsDeterministic(
  product: ProductRecord,
  reviews: ReviewRecord[]
) {
  const archetype = detectProductArchetype(product);
  const flagged = reviews.filter((r) => r.aiFlagged);
  const trusted = reviews.filter((r) => !r.aiFlagged);
  const schema = getAspectSchemaForArchetype(archetype);

  // Trường hợp chưa có đánh giá xác thực nào: trả về trung thực, KHÔNG bịa 4.7/5!
  if (trusted.length === 0) {
    return {
      productId: product.id,
      totalReviews: reviews.length,
      trustedReviews: 0,
      trustedRatingAvg: null as number | null,
      flaggedSpamCount: flagged.length,
      overallSentiment: "NEUTRAL" as const,
      summary:
        flagged.length > 0
          ? `Sản phẩm chưa có đánh giá xác thực từ người mua thực tế (AI đã tự động ẩn ${flagged.length} bình luận nghi vấn spam). Hãy là người đầu tiên chia sẻ cảm nhận sau khi trải nghiệm!`
          : `Sản phẩm hiện chưa có đánh giá nào từ người mua. Hãy là người đầu tiên chia sẻ trải nghiệm thực tế cho cộng đồng CellphoneS!`,
      pros: [],
      cons: [],
      bestFor: product.shortDescription,
      aspects: { pin: 0, camera: 0, hieuNang: 0, manHinh: 0 },
      aspectBreakdown: [] as { key: string; label: string; score: number }[],
      flaggedReviews: flagged.map((r) => ({
        id: r.id,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment
          .replace(/(?:\+?84|0)[\d.\-\s_()oO]{8,15}[\doO]/g, "[SĐT đã ẩn]")
          .replace(/https?:\/\/\S+|www\.\S+|zalo\.me\/\S+|\b[a-z0-9-]+\.(?:com|vn|net|org|io|ly|gl|me|xyz|vip|top|shop|biz|info)\S*/gi, "[Link đã ẩn]")
          .replace(/@[a-z0-9_]{3,}/gi, "[Tài khoản đã ẩn]"),
        spamScore: r.aiSpamScore ?? 0.9,
        reason: r.aiFlagReason || "Nghi vấn nội dung quảng cáo/seeding ảo",
      })),
    };
  }

  const avg = (getter: (r: ReviewRecord) => number) =>
    Number((trusted.reduce((s, r) => s + getter(r), 0) / trusted.length).toFixed(1));

  const avgRating = avg((r) => r.rating);
  const aspects = {
    pin: avg((r) => r.aspectScores?.pin ?? r.rating),
    camera: avg((r) => r.aspectScores?.camera ?? r.rating),
    hieuNang: avg((r) => r.aspectScores?.hieuNang ?? r.rating),
    manHinh: avg((r) => r.aspectScores?.manHinh ?? r.rating),
  };
  const aspectBreakdown = schema.map((item) => ({
    key: item.key,
    label: item.label,
    score: aspects[item.key],
  }));

  const overallSentiment = (avgRating >= 4 ? "POSITIVE" : avgRating >= 3 ? "NEUTRAL" : "NEGATIVE") as
    | "POSITIVE"
    | "NEUTRAL"
    | "NEGATIVE";

  const topAspect = [...aspectBreakdown].sort((a, b) => b.score - a.score)[0];
  const lowAspect = [...aspectBreakdown].sort((a, b) => a.score - b.score)[0];
  const spamClause =
    flagged.length > 0
      ? ` (đã lọc ${flagged.length} bình luận spam)`
      : "";

  const tonePhrase =
    overallSentiment === "POSITIVE"
      ? `đánh giá rất tích cực (${avgRating}/5★), nổi bật nhất ở ${topAspect.label.toLowerCase()} (${topAspect.score}/5)`
      : overallSentiment === "NEUTRAL"
      ? `đánh giá ở mức khá ổn (${avgRating}/5★), hài lòng về ${topAspect.label.toLowerCase()} nhưng có vài góp ý ở ${lowAspect.label.toLowerCase()}`
      : `phản hồi còn nhiều điểm cần cải thiện (${avgRating}/5★), đặc biệt về ${lowAspect.label.toLowerCase()}`;

  const categoryConsMap: Record<ProductArchetype, string[]> = {
    phone: [
      "Hộp máy tiêu chuẩn thường không kèm củ sạc nhanh — nên mua kèm củ sạc PD/PPS để đạt tốc độ tối đa.",
      "Sử dụng 5G hoặc quay video 4K liên tục ngoài trời máy có thể ấm nhẹ.",
    ],
    tablet: [
      "Bút cảm ứng và bàn phím rời thường mua riêng nếu dùng thay laptop.",
      "Kích thước màn hình lớn cần ốp/bao da để bảo vệ khi mang đi học/làm.",
    ],
    laptop: [
      "Khi chạy tác vụ nặng kéo dài quạt tản nhiệt có tiếng gió nhẹ để giữ máy mát.",
      "Nên bổ sung thêm hub USB-C hoặc chuột không dây để làm việc đa cổng thoải mái hơn.",
    ],
    audio: [
      "Hộp sạc bóng có thể bám nhẹ vân tay sau thời gian dùng, nên bọc thêm ốp bảo vệ.",
      "Bật chống ồn ANC liên tục sẽ tiêu hao pin nhanh hơn khoảng 15–20% so với chế độ thường.",
    ],
    watch: [
      "Bật GPS liên tục khi chạy dài sẽ tiêu tốn pin nhiều hơn chế độ đeo văn phòng hằng ngày.",
      "Nên dán thêm kính bảo vệ mặt đồng hồ nếu thường xuyên chơi thể thao cường độ cao.",
    ],
    charger: [
      "Để đạt công suất sạc tối đa cần dùng kèm cáp USB-C hỗ trợ đúng dòng (3A/5A).",
      "Khi cắm đồng thời nhiều cổng, tổng công suất sẽ chia thông minh giữa các thiết bị.",
    ],
    lens: [
      "Ống kính không tích hợp chống rung OIS riêng, phát huy tối đa trên thân máy có chống rung IBIS.",
      "Khẩu độ F2.8 nên dùng thêm filter bảo vệ thấu kính trước khi chụp ngoài trời.",
    ],
    mouse: [
      "Trọng lượng siêu nhẹ sẽ cần 1–2 ngày làm quen nếu bạn vừa chuyển từ chuột nặng truyền thống.",
      "Dùng ở tốc độ phản hồi Polling Rate cao nhất sẽ giảm nhẹ thời lượng pin.",
    ],
    beauty: [
      "Cần sử dụng đều đặn 3–4 buổi/tuần theo hướng dẫn để thấy rõ hiệu quả sáng mịn da.",
      "Nên lau sạch bề mặt silicone y tế bằng khăn mềm sau mỗi lần sử dụng.",
    ],
    accessory: [
      "Kiểm tra chuẩn cổng kết nối/kích thước tương thích với thiết bị trước khi đặt hàng.",
    ],
  };

  const categoryProsLead: Record<ProductArchetype, string> = {
    phone: `Màn hình sắc nét, thao tác mượt mà & hoàn thiện cao cấp (${topAspect.label} đạt ${topAspect.score}/5).`,
    tablet: `Màn hình rộng mượt mà cho học tập, ghi chú và giải trí (${topAspect.label} đạt ${topAspect.score}/5).`,
    laptop: `Đa nhiệm mượt mà, bàn phím & màn hình tối ưu cho học tập, lập trình và công việc (${topAspect.score}/5).`,
    audio: `Chất âm sống động, chống ồn êm tai và pin bền bỉ (${topAspect.label} đạt ${topAspect.score}/5).`,
    watch: `Hiển thị rõ dưới nắng, theo dõi sức khỏe & GPS chính xác (${topAspect.label} đạt ${topAspect.score}/5).`,
    charger: `Sạc nhanh đúng chuẩn công suất, ổn định dòng và tản nhiệt mát (${topAspect.score}/5).`,
    lens: `Độ nét quang học cao, lấy nét êm và trọng lượng gọn nhẹ (${topAspect.score}/5).`,
    mouse: `Cảm biến chính xác, không dây độ trễ cực thấp và form cầm siêu nhẹ (${topAspect.score}/5).`,
    beauty: `Chất liệu silicone y tế đeo êm mặt, ánh sáng LED dịu và dễ dùng tại nhà (${topAspect.score}/5).`,
    accessory: `Hoàn thiện chính hãng chắc chắn, tương thích ổn định (${topAspect.score}/5).`,
  };

  return {
    productId: product.id,
    totalReviews: reviews.length,
    trustedReviews: trusted.length,
    trustedRatingAvg: avgRating,
    flaggedSpamCount: flagged.length,
    overallSentiment,
    summary: `Từ ${trusted.length} đánh giá đã xác thực${spamClause}, người mua ${tonePhrase}. ${product.shortDescription}`,
    pros: [
      categoryProsLead[archetype],
      product.highlights[0] || `Hàng chính hãng nguyên seal, đầy đủ VAT & bảo hành minh bạch tại CellphoneS.`,
      (() => {
        const bestComment = trusted.find((r) => r.rating >= 4)?.comment.trim();
        if (!bestComment) return "Trải nghiệm thực tế đúng như kỳ vọng trong tầm giá.";
        return bestComment.length > 120
          ? bestComment.slice(0, 120).replace(/\s+\S*$/, "...")
          : bestComment;
      })(),
    ],
    cons: categoryConsMap[archetype],
    bestFor:
      product.needTags.length > 0
        ? `Rất hợp với khách hàng ưu tiên ${product.needTags.join(", ").toLowerCase()} muốn chọn hàng chính hãng yên tâm lâu dài.`
        : product.shortDescription,
    aspects,
    aspectBreakdown,
    flaggedReviews: flagged.map((r) => ({
      id: r.id,
      authorName: r.authorName,
      rating: r.rating,
      comment: r.comment
        .replace(/(?:\+?84|0)[\d.\-\s_()oO]{8,15}[\doO]/g, "[SĐT đã ẩn]")
        .replace(/https?:\/\/\S+|www\.\S+|zalo\.me\/\S+|\b[a-z0-9-]+\.(?:com|vn|net|org|io|ly|gl|me|xyz|vip|top|shop|biz|info)\S*/gi, "[Link đã ẩn]")
        .replace(/@[a-z0-9_]{3,}/gi, "[Tài khoản đã ẩn]"),
      spamScore: r.aiSpamScore ?? 0.9,
      reason: r.aiFlagReason || "Nghi vấn nội dung quảng cáo/seeding ảo",
    })),
  };
}

// ============================================================================
// THUẬT TOÁN 5: Trade-in Depreciation Calculator (AI #3 — Chống khớp nhầm & phủ định)
// ============================================================================
export function matchTradeInCatalogEntry(deviceName: string): TradeInPriceEntry | null {
  const q = stripVietnamese(deviceName);
  if (!q) return null;

  // Xây dựng tất cả ứng viên (tên chính + aliases), sắp xếp theo độ dài GIẢM DẦN để "iPhone 13 Pro Max" luôn thắng "iPhone 13"!
  const candidates: { key: string; entry: TradeInPriceEntry }[] = [];
  for (const entry of TRADE_IN_BASE_PRICES) {
    candidates.push({ key: stripVietnamese(entry.device), entry });
    for (const al of entry.aliases ?? []) {
      candidates.push({ key: stripVietnamese(al), entry });
    }
  }
  candidates.sort((a, b) => b.key.length - a.key.length);

  for (const c of candidates) {
    const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(c.key)}(?:$|[^a-z0-9])`);
    if (pattern.test(q)) {
      return c.entry;
    }
  }
  return null;
}

export function computeTradeInBase(input: {
  deviceName: string;
  storage: string;
  batteryHealth: number;
  conditionInput: string;
  gradePenalty?: number;
}): {
  supported: boolean;
  matchedEntry: TradeInPriceEntry | null;
  baseMarketPrice: number;
  storageMultiplier: number;
  batteryPenaltyPct: number;
  conditionPenaltyPct: number;
  estimatedValue: number;
  bonusSubsidy: number;
  grade: string;
  gradeLevel: 1 | 2 | 3 | 4;
} {
  const matched = matchTradeInCatalogEntry(input.deviceName);
  if (!matched) {
    return {
      supported: false,
      matchedEntry: null,
      baseMarketPrice: 0,
      storageMultiplier: 1,
      batteryPenaltyPct: 0,
      conditionPenaltyPct: 0,
      estimatedValue: 0,
      bonusSubsidy: 0,
      grade: "Chưa có trong bảng giá thu cũ tự động",
      gradeLevel: 1,
    };
  }

  const stLower = stripVietnamese(input.storage);
  let storageMultiplier = 1.0;
  if (/\b64(?:\s*gb)?\b/.test(stLower)) storageMultiplier = 0.86;
  else if (/\b128(?:\s*gb)?\b/.test(stLower)) storageMultiplier = 0.93;
  else if (/\b512(?:\s*gb)?\b/.test(stLower)) storageMultiplier = 1.1;
  else if (/\b1\s*tb\b|\b1024(?:\s*gb)?\b/.test(stLower)) storageMultiplier = 1.18;
  else if (/\b2\s*tb\b/.test(stLower)) storageMultiplier = 1.25;

  // Dải khấu hao pin mượt, đồng nhất copy (>=90%: 0%, 85-89%: 4%, 80-84%: 8%, <80%: 14%)
  const batteryPenalty =
    input.batteryHealth >= 90
      ? 0
      : input.batteryHealth >= 85
      ? 0.04
      : input.batteryHealth >= 80
      ? 0.08
      : 0.14;

  // Xử lý phủ định chuỗi nhiều từ (VD: "không nứt vỡ", "không cấn móp") & tránh nhầm "tuyệt vời"/"dùng với ốp"/"vỏ đẹp"/"nút bấm"
  const rawLower = String(input.conditionInput ?? "").toLowerCase();
  const rawWithoutNeg = rawLower.replace(
    /\b(?:không|ko|k|chưa|chẳng)\s+(?:bị\s+)?(?:(?:vỡ|nứt|sọc|chết|móp|cấn|trầy|xước|ám|hỏng|vào nước|mất face id|mất vân tay)(?:\s*(?:,|\/|hay|hoặc|và)?\s*)?){1,3}/gi,
    " đẹp "
  );
  const condClean = stripVietnamese(rawWithoutNeg).replace(
    /\b(?:khong|ko|k|chua|chang)\s+(?:bi\s+)?(?:(?:vo|nut|soc|chet|mop|can|tray|xuoc|am|hong|vao nuoc|mat face id|mat van tay)(?:\s*(?:,|\/|hay|hoac|va)?\s*)?){1,3}/g,
    " dep "
  );

  const hasSevereAccentedDamage = /(?:^|[^\p{L}])(?:vỡ|nứt)(?=$|[^\p{L}])/u.test(rawWithoutNeg);
  const hasSeverePhraseDamage =
    /\b(vo kinh|vo man|vo lung|be kinh|be man|nut kinh|nut man|nut lung|soc man|chet man|mat face id|mat van tay|vao nuoc|camera hong)\b/.test(
      condClean
    );

  let deterministicPenalty = 0.02;
  if (hasSevereAccentedDamage || hasSeverePhraseDamage) {
    deterministicPenalty = 0.34;
  } else if (/\b(mop|tray nhieu|can nang|can goc|xuoc sau)\b/.test(condClean)) {
    deterministicPenalty = 0.19;
  } else if (/\b(xuoc nhe|tray nhe|xuoc dam|phay|can nhe)\b/.test(condClean)) {
    deterministicPenalty = 0.08;
  }

  // Chống prompt injection hạ thấp gradePenalty khi mô tả rõ ràng có lỗi nặng (vỡ/nứt/sọc/mất Face ID)
  const conditionPenalty =
    input.gradePenalty === undefined
      ? deterministicPenalty
      : hasSevereAccentedDamage || hasSeverePhraseDamage
      ? Math.max(input.gradePenalty, deterministicPenalty)
      : input.gradePenalty;

  const totalFactor = Math.max(0.35, 1 - batteryPenalty - conditionPenalty);
  const rawValue = matched.basePrice * storageMultiplier * totalFactor;
  const estimatedValue = Math.round(rawValue / 100_000) * 100_000;

  let gradeLevel: 1 | 2 | 3 | 4 = 1;
  let grade = "Loại 1 — Đẹp như mới (99%)";
  let subsidyRatio = 1.0;

  if (conditionPenalty <= 0.05) {
    gradeLevel = 1;
    grade = "Loại 1 — Đẹp như mới (99%)";
    subsidyRatio = 1.0;
  } else if (conditionPenalty <= 0.14) {
    gradeLevel = 2;
    grade = "Loại 2 — Trầy xước nhẹ (97%)";
    subsidyRatio = 1.0;
  } else if (conditionPenalty <= 0.25) {
    gradeLevel = 3;
    grade = "Loại 3 — Có cấn/xước rõ (93%)";
    subsidyRatio = 0.7;
  } else {
    gradeLevel = 4;
    grade = "Loại 4 — Nứt kính/Lỗi ngoại hình";
    subsidyRatio = 0.45;
  }

  const bonusSubsidy = Math.min(
    Math.round((matched.bonusSubsidy * subsidyRatio) / 100_000) * 100_000,
    Math.round((estimatedValue * 0.35) / 100_000) * 100_000
  );

  return {
    supported: true,
    matchedEntry: matched,
    baseMarketPrice: matched.basePrice,
    storageMultiplier,
    batteryPenaltyPct: Math.round(batteryPenalty * 100),
    conditionPenaltyPct: Math.round(conditionPenalty * 100),
    estimatedValue,
    bonusSubsidy,
    grade,
    gradeLevel,
  };
}

// ============================================================================
// THUẬT TOÁN 6: Demand & Inventory Forecasting (AI #9 — Chuẩn xác & đồng bộ ngưỡng)
// ============================================================================
export function computeDemandForecast(orders: OrderRecord[], products: ProductRecord[]) {
  const validOrders = orders.filter(
    (o) => o.orderStatus !== "CANCELLED" && o.paymentStatus !== "FAILED"
  );
  const validTimes = validOrders
    .map((o) => Date.parse(o.createdAt))
    .filter((t) => Number.isFinite(t));

  const latestTime = validTimes.length > 0 ? Math.max(...validTimes) : Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

  const monthlyMap = new Map<
    string,
    { month: string; revenue: number; orders: number; maxDay: number; daysInMonth: number }
  >();
  const skuSales30d = new Map<string, number>();
  const skuSalesTotal = new Map<string, number>();

  for (const order of validOrders) {
    const ts = Date.parse(order.createdAt);
    if (!Number.isFinite(ts)) continue;
    // Gom nhóm theo múi giờ Việt Nam (GMT+7)
    const d = new Date(ts + VN_OFFSET_MS);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const key = `${y}-${String(m).padStart(2, "0")}`;

    const existing = monthlyMap.get(key) ?? {
      month: key,
      revenue: 0,
      orders: 0,
      maxDay: 0,
      daysInMonth,
    };
    existing.revenue += order.totalAmount;
    existing.orders += 1;
    existing.maxDay = Math.max(existing.maxDay, day);
    monthlyMap.set(key, existing);

    const ageMs = latestTime - ts;
    const isLast30d = ageMs >= 0 && ageMs <= thirtyDaysMs;
    for (const item of order.items) {
      skuSalesTotal.set(item.productId, (skuSalesTotal.get(item.productId) ?? 0) + item.quantity);
      if (isLast30d) {
        skuSales30d.set(item.productId, (skuSales30d.get(item.productId) ?? 0) + item.quantity);
      }
    }
  }

  const rawHistory = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));
  const history = rawHistory.map((row, idx) => {
    const isLatest = idx === rawHistory.length - 1;
    const isPartial = isLatest && rawHistory.length >= 2 && row.maxDay < Math.floor(row.daysInMonth * 0.8);
    return {
      month: row.month,
      revenue: row.revenue,
      orders: row.orders,
      isPartial,
    };
  });

  const completedHistory = history.filter((h) => !h.isPartial);
  const modelSeries = completedHistory.length >= 2 ? completedHistory : history;
  const activeMonths = Math.max(1, modelSeries.length);

  let forecastNext30dRevenue = 0;
  let forecastNext30dOrders = 0;
  let growthPercent = 0;
  let demandGrowthRate = 0;

  if (modelSeries.length > 0) {
    const lastThree = modelSeries.slice(-3);
    const allWeights = [0.2, 0.3, 0.5];
    const weights = allWeights.slice(-lastThree.length);
    const wSum = weights.reduce((a, b) => a + b, 0);

    const wmaRevenue = lastThree.reduce((acc, r, i) => acc + r.revenue * weights[i], 0) / wSum;
    const wmaOrders = lastThree.reduce((acc, r, i) => acc + r.orders * weights[i], 0) / wSum;

    // Compound Monthly Growth Rate (CMGR) mượt, không bị chia sai N
    const first = modelSeries[0];
    const latest = modelSeries[modelSeries.length - 1];
    const intervals = Math.max(1, modelSeries.length - 1);
    const rawCmgr =
      modelSeries.length >= 2 && first.revenue > 0 && latest.revenue > 0
        ? Math.pow(latest.revenue / first.revenue, 1 / intervals) - 1
        : 0.08;
    const cmgr = Math.max(-0.15, Math.min(0.22, rawCmgr));
    demandGrowthRate = cmgr;

    // Kết hợp WMA (bù độ trễ 1.6 kỳ) & xu hướng từ tháng hoàn tất gần nhất để dự báo sát thực tế
    const trendProjectedRev = wmaRevenue * (1 + cmgr * 1.65);
    const latestProjectedRev = latest.revenue * (1 + cmgr * 0.85);
    forecastNext30dRevenue = Math.round((trendProjectedRev + latestProjectedRev) / 2);

    const trendProjectedOrders = wmaOrders * (1 + cmgr * 1.65);
    const latestProjectedOrders = latest.orders * (1 + cmgr * 0.85);
    forecastNext30dOrders = Math.max(1, Math.round((trendProjectedOrders + latestProjectedOrders) / 2));

    growthPercent =
      latest.revenue > 0
        ? Math.round(((forecastNext30dRevenue - latest.revenue) / latest.revenue) * 100)
        : 0;
  }

  // Phân loại cảnh báo tồn kho chuẩn ngưỡng: <=14N Nhập gấp | <=30N Theo dõi | >=90N & tồn>=25 Tồn cao
  const statusRank = { RESTOCK_URGENT: 0, WATCH: 1, OVERSTOCK: 2, HEALTHY: 3 };
  const inventoryAlerts = products
    .map((p) => {
      const stockTotal = p.variants.reduce((sum, v) => sum + v.stockTotal, 0);
      const sold30d = skuSales30d.get(p.id) ?? 0;
      const soldTotal = skuSalesTotal.get(p.id) ?? 0;
      const monthlyAvg = soldTotal / activeMonths;

      const baseMonthlyDemand =
        sold30d > 0 && monthlyAvg > 0
          ? sold30d * 0.7 + monthlyAvg * 0.3
          : sold30d > 0
          ? sold30d
          : monthlyAvg;

      const projected30dDemand =
        baseMonthlyDemand > 0
          ? Math.max(1, Math.round(baseMonthlyDemand * (1 + Math.max(0, demandGrowthRate))))
          : 0;

      const daysOfCover =
        projected30dDemand > 0
          ? Math.round((stockTotal / projected30dDemand) * 30)
          : stockTotal > 0
          ? 999
          : 0;

      let status: "RESTOCK_URGENT" | "WATCH" | "OVERSTOCK" | "HEALTHY" = "HEALTHY";
      let recommendedRestock = 0;

      if (stockTotal === 0 || (projected30dDemand > 0 && daysOfCover <= 14)) {
        status = "RESTOCK_URGENT";
        recommendedRestock = Math.max(5, Math.ceil(projected30dDemand * 1.5) - stockTotal);
      } else if (projected30dDemand > 0 && daysOfCover <= 30) {
        status = "WATCH";
        recommendedRestock = Math.max(3, Math.ceil(projected30dDemand * 1.25) - stockTotal);
      } else if ((daysOfCover >= 90 && stockTotal >= 25) || (projected30dDemand === 0 && stockTotal >= 30)) {
        status = "OVERSTOCK";
        recommendedRestock = 0;
      }

      return {
        productId: p.id,
        slug: p.slug,
        name: p.name,
        categoryName: p.categoryName,
        stockTotal,
        sold30d,
        projected30dDemand,
        daysOfCover,
        status,
        recommendedRestock,
        basePrice: getEffectivePrice(p),
      };
    })
    .sort((a, b) => {
      const rankDiff = statusRank[a.status] - statusRank[b.status];
      if (rankDiff !== 0) return rankDiff;
      if (a.status === "OVERSTOCK") return b.stockTotal - a.stockTotal;
      return a.daysOfCover - b.daysOfCover;
    });

  const anchorMonth = modelSeries[modelSeries.length - 1]?.month;
  let nextMonthIso = "";
  if (anchorMonth && /^\d{4}-\d{2}$/.test(anchorMonth)) {
    const [yy, mm] = anchorMonth.split("-").map(Number);
    const nextDate = new Date(Date.UTC(yy, mm, 1)); // mm is 1-based -> next month!
    nextMonthIso = `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, "0")}`;
  } else {
    const now = new Date(latestTime);
    const nextDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    nextMonthIso = `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, "0")}`;
  }

  return {
    history,
    forecastNextMonth: {
      month: `${nextMonthIso} (Dự báo AI)`,
      monthIso: nextMonthIso,
      revenue: forecastNext30dRevenue,
      orders: forecastNext30dOrders,
      growthPercent,
    },
    inventoryAlerts,
  };
}
