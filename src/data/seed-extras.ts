import type {
  BranchRecord,
  OrderRecord,
  ReviewRecord,
  UserRecord,
  VoucherRecord,
  WarrantyRecord,
} from "@/types";
import { SEED_PRODUCTS } from "./seed-catalog";

export const SEED_BRANCHES: BranchRecord[] = [
  {
    id: "br-hn-1",
    code: "HN-THAIHA",
    name: "CellphoneS 117 Thái Hà",
    city: "Hà Nội",
    district: "Đống Đa",
    address: "117 Thái Hà, P. Trung Liệt, Q. Đống Đa, TP. Hà Nội",
    phone: "02471000117",
  },
  {
    id: "br-hn-2",
    code: "HN-CAUGIAY",
    name: "CellphoneS 306 Cầu Giấy",
    city: "Hà Nội",
    district: "Cầu Giấy",
    address: "306 Cầu Giấy, P. Dịch Vọng, Q. Cầu Giấy, TP. Hà Nội",
    phone: "02471000306",
  },
  {
    id: "br-hcm-1",
    code: "HCM-NGUYENTHAIHOC",
    name: "CellphoneS 134 Nguyễn Thái Học",
    city: "Hồ Chí Minh",
    district: "Quận 1",
    address: "134 Nguyễn Thái Học, P. Phạm Ngũ Lão, Quận 1, TP. HCM",
    phone: "02871000134",
  },
  {
    id: "br-hcm-2",
    code: "HCM-QUANGTRUNG",
    name: "CellphoneS 55B Trần Quang Khải",
    city: "Hồ Chí Minh",
    district: "Quận 1",
    address: "55B Trần Quang Khải, P. Tân Định, Quận 1, TP. HCM",
    phone: "02871000055",
  },
  {
    id: "br-dn-1",
    code: "DN-NGUYENVANLINH",
    name: "CellphoneS 369 Nguyễn Văn Linh",
    city: "Đà Nẵng",
    district: "Thanh Khê",
    address: "369 Nguyễn Văn Linh, P. Thạc Gián, Q. Thanh Khê, TP. Đà Nẵng",
    phone: "02367100369",
  },
];

export const SEED_VOUCHERS: VoucherRecord[] = [
  {
    id: "vch-1",
    code: "CELLPHONESAI",
    title: "Giảm 500K trải nghiệm mua sắm cùng CellphoneS AI",
    discountType: "FIXED",
    discountValue: 500_000,
    minOrderAmount: 5_000_000,
    active: true,
    expiresAt: "2027-06-30T23:59:59.000Z",
  },
  {
    id: "vch-2",
    code: "SMEMBER5",
    title: "Giảm 5% tối đa 1.000.000đ cho thành viên Smember",
    discountType: "PERCENT",
    discountValue: 5,
    maxDiscount: 1_000_000,
    minOrderAmount: 3_000_000,
    active: true,
    expiresAt: "2027-06-30T23:59:59.000Z",
  },
  {
    id: "vch-3",
    code: "SINHVIEN300",
    title: "Ưu đãi S-Student giảm ngay 300.000đ cho Laptop & Tablet",
    discountType: "FIXED",
    discountValue: 300_000,
    minOrderAmount: 2_000_000,
    active: true,
    expiresAt: "2027-06-30T23:59:59.000Z",
  },
  {
    id: "vch-4",
    code: "PHUKIEN10",
    title: "Giảm 10% tối đa 250.000đ khi mua phụ kiện & âm thanh",
    discountType: "PERCENT",
    discountValue: 10,
    maxDiscount: 250_000,
    minOrderAmount: 400_000,
    active: true,
    expiresAt: "2027-06-30T23:59:59.000Z",
  },
];

// Password mặc định cho các tài khoản Demo là: "123456"
// Hash bcrypt thật cho "123456" (cost 10, đã verify bằng bcryptjs.compareSync)
const DEMO_HASH_123456 = "$2b$10$QpJkPdfh7suyCqqXr/mECuHhzWt7eIdaabQ17uHoue1ZAEo.KMfTW";

export const SEED_USERS: UserRecord[] = [
  {
    id: "user-svip",
    email: "svip@cellphones.vn",
    name: "Nguyễn Minh Hoàng (S-VIP)",
    phone: "0988123456",
    passwordHash: DEMO_HASH_123456,
    role: "CUSTOMER",
    smemberTier: "S_VIP",
    smemberPoints: 18_450,
    totalSpent: 94_500_000,
    createdAt: "2025-03-10T08:00:00.000Z",
  },
  {
    id: "user-smem",
    email: "sinhvien@cellphones.vn",
    name: "Trần Thảo Vy (S-Mem)",
    phone: "0912345678",
    passwordHash: DEMO_HASH_123456,
    role: "CUSTOMER",
    smemberTier: "S_MEM",
    smemberPoints: 4_200,
    totalSpent: 26_800_000,
    createdAt: "2025-09-14T08:00:00.000Z",
  },
  {
    id: "user-admin",
    email: "admin@cellphones.vn",
    name: "Quản trị viên CellphoneS",
    phone: "18002097",
    passwordHash: DEMO_HASH_123456,
    role: "ADMIN",
    smemberTier: "S_VIP",
    smemberPoints: 99_999,
    totalSpent: 150_000_000,
    createdAt: "2024-01-01T08:00:00.000Z",
  },
];

interface SeedReviewTemplate {
  author: string;
  rating: number;
  comment: string;
  sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE";
  aspects: { pin: number; camera: number; hieuNang: number; manHinh: number };
}

const PHONE_TABLET_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Phạm Đức Anh",
    rating: 5,
    comment: "Máy rất mượt, màn hình 120Hz sáng đẹp nhìn ngoài trời cực rõ. Pin mình dùng hỗn hợp mạng xã hội, chụp ảnh và nhắn tin cả ngày tối vẫn còn hơn 30%. Giao hàng 2 giờ tại Thái Hà rất nhanh.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.9, hieuNang: 5.0, manHinh: 5.0 },
  },
  {
    author: "Lê Thu Hương",
    rating: 5,
    comment: "Camera chụp chân dung và chụp đêm rất ấn tượng, màu tự nhiên không bị bệt. Nhân viên hỗ trợ thu cũ đổi mới nhanh gọn, được trợ giá thêm Smember rất hời.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.6, camera: 5.0, hieuNang: 4.8, manHinh: 4.9 },
  },
  {
    author: "Nguyễn Quốc Bảo",
    rating: 4,
    comment: "Hiệu năng mạnh, chiến Liên Quân với Genshin ổn định FPS, nhưng chơi liên tục hơn 1 tiếng thì mặt lưng hơi ấm nhẹ. Bù lại sạc nhanh và màn hình quá đẹp trong tầm giá.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.3, camera: 4.5, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Trần Gia Huy",
    rating: 4,
    comment: "Thiết kế hoàn thiện cao cấp, cầm chắc tay. Chỉ hơi tiếc là trong hộp không kèm củ sạc nhanh phải mua thêm củ Anker 45W, còn lại mọi thứ đều hài lòng.",
    sentiment: "NEUTRAL",
    aspects: { pin: 4.5, camera: 4.6, hieuNang: 4.7, manHinh: 4.8 },
  },
  {
    author: "Võ Thị Ngọc Mai",
    rating: 5,
    comment: "Mình mua phục vụ học đại học và làm việc di động, máy chạy mát, pin cực trâu mang đi học cả ngày không cần tìm ổ cắm. Sẽ tiếp tục ủng hộ CellphoneS.",
    sentiment: "POSITIVE",
    aspects: { pin: 5.0, camera: 4.4, hieuNang: 4.8, manHinh: 4.7 },
  },
  {
    author: "Hoàng Tuấn Kiệt",
    rating: 2,
    comment: "Pin tụt hơi nhanh khi bật 5G và quay video 4K liên tục ngoài trời nắng. Hy vọng bản cập nhật phần mềm tới sẽ tối ưu nhiệt độ và thời lượng pin tốt hơn.",
    sentiment: "NEGATIVE",
    aspects: { pin: 2.6, camera: 4.2, hieuNang: 4.1, manHinh: 4.5 },
  },
];

const LAPTOP_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Nguyễn Minh Quân",
    rating: 5,
    comment: "Mở VS Code, Docker và hơn 20 tab Chrome vẫn chạy phà phà, quạt tản nhiệt êm. Bàn phím gõ rất đầm tay, mang lên trường làm đồ án cả buổi không cần cắm sạc.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.2, hieuNang: 5.0, manHinh: 4.9 },
  },
  {
    author: "Trần Khánh Linh",
    rating: 5,
    comment: "Màn hình chuẩn màu làm thiết kế và dựng clip rất sướng, trọng lượng gọn nhẹ bỏ vừa balo. Được giảm thêm S-Student và hỗ trợ trả góp 0% cực kỳ dễ mua.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.7, camera: 4.3, hieuNang: 4.9, manHinh: 5.0 },
  },
  {
    author: "Bùi Hải Đăng",
    rating: 4,
    comment: "Hiệu năng vượt mong đợi trong tầm giá, build nhôm chắc chắn. Chỉ hơi ít cổng USB-A nên mình mua kèm thêm hub chuyển đổi và chuột không dây ở CellphoneS.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.5, camera: 4.0, hieuNang: 4.9, manHinh: 4.7 },
  },
  {
    author: "Đặng Minh Khoa",
    rating: 4,
    comment: "Hàng chính hãng nguyên seal đầy đủ VAT, nhân viên cài đặt phần mềm cơ bản hỗ trợ tận tình. Dùng tác vụ nặng quạt hơi kêu nhẹ nhưng máy vẫn mát tay.",
    sentiment: "NEUTRAL",
    aspects: { pin: 4.4, camera: 4.0, hieuNang: 4.7, manHinh: 4.6 },
  },
];

const AUDIO_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Phạm Thùy Dương",
    rating: 5,
    comment: "Chống ồn chủ động ANC rất êm, đi xe buýt hay ngồi quán cà phê bật lên là tách biệt hẳn tiếng ồn xung quanh. Đeo lâu 2–3 tiếng không bị đau tai.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.5, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Lê Hoàng Phúc",
    rating: 5,
    comment: "Âm bass chắc, vocal sáng rõ nghe nhạc pop lẫn podcast đều hay. Kết nối đa thiết bị chuyển từ điện thoại sang laptop cực mượt, pin dùng cả tuần mới sạc.",
    sentiment: "POSITIVE",
    aspects: { pin: 5.0, camera: 4.6, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Ngô Gia Khánh",
    rating: 4,
    comment: "Micro gọi điện ngoài đường lọc gió tốt, hộp sạc nhỏ gọn dễ bỏ túi. Điểm trừ nhỏ là bề mặt vỏ dễ bám nhẹ dấu vân tay, bọc thêm ốp silicon là đẹp ngay.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.6, camera: 4.4, hieuNang: 4.6, manHinh: 4.5 },
  },
  {
    author: "Vũ Thành Long",
    rating: 4,
    comment: "Đúng hàng chính hãng bảo hành điện tử nhanh, giao siêu tốc 2 giờ. Chất âm cân bằng dễ nghe, rất đáng tiền khi săn được giá ưu đãi Smember.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.7, camera: 4.5, hieuNang: 4.8, manHinh: 4.6 },
  },
];

const WATCH_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Trịnh Văn Nam",
    rating: 5,
    comment: "Bắt GPS ngoài trời cực nhanh, đo nhịp tim và giấc ngủ rất sát thực tế. Màn hình AMOLED hiển thị sắc nét ngay dưới nắng gắt, đeo chạy bộ rất nhẹ cổ tay.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.9, camera: 4.6, hieuNang: 4.9, manHinh: 5.0 },
  },
  {
    author: "Lý Mỹ Hạnh",
    rating: 5,
    comment: "Mặt đồng hồ sang trọng, dây đeo êm không gây bí da khi tập gym. Nhận thông báo cuộc gọi, tin nhắn tiếng Việt không bị lỗi font, pin bền rất yên tâm.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.5, hieuNang: 4.8, manHinh: 4.9 },
  },
  {
    author: "Hoàng Gia Minh",
    rating: 4,
    comment: "Hoàn thiện khung viền chắc chắn, kháng nước đi mưa bơi lội thoải mái. App đồng bộ dữ liệu sức khỏe trực quan, chỉ cần sạc nhanh đầy trong chưa tới 1 tiếng.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.6, camera: 4.4, hieuNang: 4.7, manHinh: 4.8 },
  },
  {
    author: "Đỗ Hữu Tín",
    rating: 4,
    comment: "Mua kèm điện thoại được giảm thêm giá rất hời. Nhân viên hướng dẫn kết nối và dán màn hình cẩn thận ngay tại cửa hàng.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.7, camera: 4.3, hieuNang: 4.6, manHinh: 4.7 },
  },
];

const CHARGER_ACCESSORY_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Nguyễn Văn Thành",
    rating: 5,
    comment: "Sạc cực nhanh đúng chuẩn PD/PPS, cắm sạc cho iPhone lẫn MacBook đều ổn định dòng điện và sờ vào củ sạc chỉ hơi ấm nhẹ nhờ công nghệ GaN. Rất đáng tiền!",
    sentiment: "POSITIVE",
    aspects: { pin: 5.0, camera: 4.8, hieuNang: 4.9, manHinh: 4.9 },
  },
  {
    author: "Trần Minh Thư",
    rating: 5,
    comment: "Thiết kế gọn gàng bỏ túi mang đi công tác siêu tiện, hoàn thiện chắc chắn cầm đầm tay. Mua kèm điện thoại tại CellphoneS được giảm giá combo và bảo hành 1 đổi 1 yên tâm.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.9, camera: 4.8, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Lê Quốc Huy",
    rating: 4,
    comment: "Tốc độ sạc rất ổn định, chia dòng thông minh khi cắm nhiều thiết bị cùng lúc không bị ngắt kết nối. Hộp đóng gói chính hãng nguyên tem phân phối.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.7, camera: 4.6, hieuNang: 4.8, manHinh: 4.7 },
  },
  {
    author: "Phạm Hải Yến",
    rating: 4,
    comment: "Đặt giao 2 giờ có ngay, dùng nửa tháng thấy pin điện thoại rất ổn định không bị nóng máy hay loạn cảm ứng như sạc trôi nổi.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.7, hieuNang: 4.7, manHinh: 4.7 },
  },
];

const LENS_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Đoàn Thanh Sơn",
    rating: 5,
    comment: "Ống kính nét căng ngay từ khẩu F2.8, xóa phông mượt và lấy nét tự động cực êm khi quay vlog. Trọng lượng 285g gắn lên body Fujifilm cầm cả ngày không mỏi tay.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 5.0, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Nguyễn Ngọc Anh",
    rating: 5,
    comment: "Dải tiêu cự 18-50mm quá đa dụng cho chụp du lịch lẫn chân dung đời thường. Săn được giá Flash Sale tại CellphoneS tiết kiệm hơn 2 triệu, hàng chính hãng nguyên seal.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.7, camera: 5.0, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Vũ Hoàng Lâm",
    rating: 4,
    comment: "Chất lượng quang học rất tốt so với kích thước nhỏ gọn, vòng zoom mượt. Hơi tiếc không có chống rung OIS trên lens nhưng dùng chung body có IBIS thì quá tuyệt.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.5, camera: 4.8, hieuNang: 4.7, manHinh: 4.6 },
  },
  {
    author: "Trần Nhật Minh",
    rating: 5,
    comment: "Giao nhanh đóng gói chống sốc kỹ lưỡng, ngàm khớp chắc chắn không rơ. Rất hài lòng cho bộ gear quay chụp sáng tạo nội dung.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.9, hieuNang: 4.8, manHinh: 4.8 },
  },
];

const MOUSE_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Lê Đức Thịnh",
    rating: 5,
    comment: "Chuột siêu nhẹ 58g vẩy tâm FPS cực sướng, kết nối không dây Lightspeed hoàn toàn không cảm nhận được độ trễ. Click đanh giòn, pin dùng cả tuần chưa phải sạc.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.9, camera: 4.8, hieuNang: 5.0, manHinh: 4.9 },
  },
  {
    author: "Phạm Gia Bảo",
    rating: 5,
    comment: "Cảm biến HERO 2 tracking chính xác trên mọi bề mặt pad chuột, form cầm ôm tay không bị mỏi cổ tay khi leo rank lẫn làm việc cả ngày.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.7, hieuNang: 5.0, manHinh: 4.8 },
  },
  {
    author: "Nguyễn Tuấn Vũ",
    rating: 4,
    comment: "Săn Flash Sale giảm 43% quá hời cho dòng chuột Esports. Feet chuột trượt mượt, có dây sạc USB-C kèm theo rất tiện.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.7, camera: 4.6, hieuNang: 4.9, manHinh: 4.7 },
  },
  {
    author: "Đinh Quang Khải",
    rating: 5,
    comment: "Hàng chính hãng bảo hành dài, nút bấm không bị double-click. Ghép cặp với laptop gaming là chuẩn bài.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.7, hieuNang: 4.9, manHinh: 4.8 },
  },
];

const BEAUTY_REVIEWS: SeedReviewTemplate[] = [
  {
    author: "Nguyễn Phương Thảo",
    rating: 5,
    comment: "Chất liệu silicone y tế mềm nhẹ đeo rất êm mặt, không bị nặng sống mũi như mấy loại mặt nạ nhựa cứng. Ánh sáng LED dịu mắt, dùng đều đặn 3 tuần thấy da sáng mịn hơn hẳn.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.9, camera: 4.8, hieuNang: 4.9, manHinh: 4.9 },
  },
  {
    author: "Trần Hồng Nhung",
    rating: 5,
    comment: "Săn Flash Sale giảm hơn 50% quá hời luôn! Thao tác bật tắt chế độ ánh sáng đỏ và cận hồng ngoại rất dễ, pin sạc USB-C tiện mang đi du lịch.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.8, hieuNang: 4.9, manHinh: 4.8 },
  },
  {
    author: "Lê Bảo Ngọc",
    rating: 4,
    comment: "Dễ vệ sinh sau mỗi lần đắp, có dây đeo cố định chắc chắn giúp vừa chăm sóc da vừa đọc sách thư giãn. Giao hàng CellphoneS rất nhanh và nguyên seal.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.6, camera: 4.6, hieuNang: 4.7, manHinh: 4.7 },
  },
  {
    author: "Phạm Thanh Trúc",
    rating: 5,
    comment: "Đóng gói sang trọng, mua làm quà tặng rất đẹp. Bảo hành chính hãng rõ ràng nên yên tâm dùng lâu dài cho da mặt.",
    sentiment: "POSITIVE",
    aspects: { pin: 4.8, camera: 4.7, hieuNang: 4.8, manHinh: 4.8 },
  },
];

function pickSeedReviewPool(product: (typeof SEED_PRODUCTS)[number]): SeedReviewTemplate[] {
  const lower = product.name.toLowerCase();
  if (lower.includes("lens") || lower.includes("ống kính")) return LENS_REVIEWS;
  if (lower.includes("chuột") || lower.includes("mouse")) return MOUSE_REVIEWS;
  if (lower.includes("mặt nạ") || lower.includes("halio")) return BEAUTY_REVIEWS;
  if (product.categorySlug === "laptop") return LAPTOP_REVIEWS;
  if (product.categorySlug === "am-thanh") return AUDIO_REVIEWS;
  if (product.categorySlug === "dong-ho") return WATCH_REVIEWS;
  if (product.categorySlug === "phu-kien") return CHARGER_ACCESSORY_REVIEWS;
  return PHONE_TABLET_REVIEWS;
}

// Mẫu review ảo/spam có chủ đích để tính năng AI Review Fraud Detector & Admin Moderation phát hiện rõ nét
const SPAM_REVIEW_TEMPLATES: { author: string; rating: number; comment: string; reason: string }[] = [
  {
    author: "ShopReVoDich99",
    rating: 5,
    comment: "Tuyệt vời quá 10 điểm!!! Ai muốn mua mã giảm giá rẻ hơn 50% nhắn zalo 0900111222 hoặc vào link bit.ly/sale-ao-999 nhận ngay nhé!!!",
    reason: "Chứa số điện thoại/link quảng cáo ngoài sàn (Spam kéo khách)",
  },
  {
    author: "user_88219a",
    rating: 5,
    comment: "Good good good ok ok ok ok đẹp lắm mua ngay đi mọi người ơi shop uy tín số 1 vũ trụ 10000 sao luôn nha",
    reason: "Nội dung lặp từ máy móc, thiếu trải nghiệm sử dụng thực tế (Seeding ảo)",
  },
  {
    author: "KiemTienOnline24h",
    rating: 1,
    comment: "Tệ lắm đừng mua ở đây, qua bên mình bán hàng xách tay giá nửa tiền inbox telegram @dealsieure nha",
    reason: "Bình luận 1 sao cạnh tranh không lành mạnh kèm kéo khách sang Telegram",
  },
];

export function buildSeedReviews(): ReviewRecord[] {
  const reviews: ReviewRecord[] = [];
  let counter = 1;

  SEED_PRODUCTS.forEach((product, pIdx) => {
    const pool = pickSeedReviewPool(product);
    const realCount = pIdx < 8 ? Math.min(6, pool.length) : Math.min(4, pool.length);
    for (let i = 0; i < realCount; i++) {
      const tpl = pool[(pIdx + i) % pool.length];
      reviews.push({
        id: `rev-${counter++}`,
        productId: product.id,
        authorName: tpl.author,
        rating: tpl.rating,
        comment: tpl.comment,
        isVerifiedPurchase: true,
        aiSentiment: tpl.sentiment,
        aiSpamScore: 0.05,
        aiFlagged: false,
        aspectScores: tpl.aspects,
        createdAt: new Date(Date.UTC(2026, 8 + (i % 3), 3 + ((pIdx + i * 3) % 24))).toISOString(),
      });
    }

    // Gắn 1 review spam có chủ đích cho nhóm sản phẩm nổi bật để demo AI Review Fraud Detector
    if (pIdx % 2 === 0) {
      const spam = SPAM_REVIEW_TEMPLATES[pIdx % SPAM_REVIEW_TEMPLATES.length];
      reviews.push({
        id: `rev-${counter++}`,
        productId: product.id,
        authorName: spam.author,
        rating: spam.rating,
        comment: spam.comment,
        isVerifiedPurchase: false,
        aiSentiment: spam.rating <= 2 ? "NEGATIVE" : "POSITIVE",
        aiSpamScore: 0.94,
        aiFlagged: true,
        aiFlagReason: spam.reason,
        createdAt: new Date(Date.UTC(2026, 11, 2 + (pIdx % 14))).toISOString(),
      });
    }
  });

  return reviews;
}

export const SEED_REVIEWS: ReviewRecord[] = buildSeedReviews();

// Sinh lịch sử 6 tháng đơn hàng (07/2026 -> 12/2026) có phân bố cầu thực tế cho BI & Dự báo tồn kho
export function buildSeedOrders(): OrderRecord[] {
  const orders: OrderRecord[] = [];
  const customers = [
    { name: "Nguyễn Minh Hoàng", phone: "0988123456", email: "svip@cellphones.vn", userId: "user-svip" },
    { name: "Trần Thảo Vy", phone: "0912345678", email: "sinhvien@cellphones.vn", userId: "user-smem" },
    { name: "Phạm Anh Tuấn", phone: "0903456789", email: "tuan.pham@gmail.com" },
    { name: "Lê Ngọc Diệp", phone: "0977234567", email: "diep.le@gmail.com" },
    { name: "Vũ Hoàng Nam", phone: "0934888999", email: "nam.vu@gmail.com" },
    { name: "Đỗ Thanh Tùng", phone: "0965112233", email: "tung.do@gmail.com" },
  ];

  // Tháng 7 -> Tháng 12/2026 (tăng trưởng mượt mà đều đặn mùa Back-to-School & Cuối năm Noel)
  const monthlyCounts = [28, 34, 41, 49, 58, 70];
  // 15 vị trí ưu tiên: pIdx=14,15 (tồn thấp 10-11 sp -> Nhập gấp <=14N), pIdx=12,19 (tồn 14-15 sp -> Theo dõi 15-30N)
  const hotPool = [0, 1, 2, 12, 14, 15, 19, 3, 7, 8, 9, 14, 15, 12, 19];
  let seq = 1001;
  let hotCursor = 0;

  monthlyCounts.forEach((count, mOffset) => {
    const month = 6 + mOffset; // 0-indexed: 6=July ... 11=Dec
    for (let i = 0; i < count; i++) {
      const isHotOrder = i % 5 !== 0;
      const pIdx = isHotOrder
        ? hotPool[hotCursor++ % hotPool.length] % SEED_PRODUCTS.length
        : (i + mOffset * 3) % SEED_PRODUCTS.length;
      const prod = SEED_PRODUCTS[pIdx];
      const variant = prod.variants[i % prod.variants.length];
      const cust = customers[(i + mOffset) % customers.length];
      const branch = SEED_BRANCHES[(i + mOffset) % SEED_BRANCHES.length];
      const deliveryMethod: OrderRecord["deliveryMethod"] = i % 3 === 0 ? "PICKUP" : "DELIVERY_2H";
      // Sản lượng tăng nhẹ dần theo 6 tháng (qty tối đa 3 chiếc, KHÔNG có đỉnh nhảy vọt riêng tháng 12!)
      const isUrgentVel = pIdx === 14 || pIdx === 15;
      const isWatchVel = pIdx === 12 || pIdx === 19;
      const isMidVel = pIdx === 0 || pIdx === 1 || pIdx === 2;
      const qty =
        prod.categorySlug === "phu-kien"
          ? (i % 2) + 1
          : isUrgentVel
          ? mOffset < 2
            ? 2
            : 3
          : isWatchVel
          ? mOffset < 3
            ? 1
            : 2
          : isMidVel && mOffset >= 3 && i % 2 === 0
          ? 2
          : 1;
      const subtotal = variant.price * qty;
      const smemberDiscount = cust.userId === "user-svip" ? Math.min(Math.round(subtotal * 0.03), 1_500_000) : 0;
      const voucherDiscount = i % 4 === 0 ? 500_000 : 0;
      const totalAmount = Math.max(0, subtotal - smemberDiscount - voucherDiscount);
      const day = Math.min(28, 1 + Math.floor((i / count) * 27));
      const isRecent = month === 11 && day >= 14;

      const methods: OrderRecord["paymentMethod"][] = ["VNPAY_QR", "MOMO_QR", "COD", "INSTALLMENT"];
      const paymentMethod = methods[(i + mOffset) % methods.length];

      orders.push({
        id: `ord-${seq}`,
        orderCode: `CPS-${2026}${String(month + 1).padStart(2, "0")}-${seq}`,
        userId: cust.userId,
        customerName: cust.name,
        customerPhone: cust.phone,
        customerEmail: cust.email,
        shippingAddress: deliveryMethod === "PICKUP" ? `Nhận tại ${branch.name}` : branch.address,
        branchId: branch.id,
        deliveryMethod,
        paymentMethod,
        paymentStatus: isRecent && paymentMethod === "COD" ? "PENDING" : "PAID",
        orderStatus: isRecent ? (i % 2 === 0 ? "CONFIRMED" : "SHIPPING") : "DELIVERED",
        subtotal,
        smemberDiscount,
        voucherDiscount,
        tradeInCredit: 0,
        totalAmount,
        voucherCode: voucherDiscount > 0 ? "CELLPHONESAI" : undefined,
        items: [
          {
            id: `oi-${seq}-1`,
            productId: prod.id,
            variantId: variant.id,
            productName: prod.name,
            variantLabel: `${variant.storage} - ${variant.colorName}`,
            unitPrice: variant.price,
            quantity: qty,
            imei: prod.categorySlug === "dien-thoai" ? `35891209${String(seq).padStart(7, "0")}` : undefined,
          },
        ],
        createdAt: new Date(Date.UTC(2026, month, day, 9 + (i % 10), 15)).toISOString(),
      });
      seq++;
    }
  });

  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const SEED_ORDERS: OrderRecord[] = buildSeedOrders();

export const SEED_WARRANTIES: WarrantyRecord[] = [
  {
    id: "war-1",
    imei: "358912091234561",
    serialNumber: "F2LZN98K18PRO",
    productName: "iPhone 18 Pro 256GB | Chính hãng VN/A",
    variantLabel: "256GB - Đỏ Burgundy",
    customerName: "Nguyễn Minh Hoàng",
    customerPhone: "0988123456",
    purchaseDate: "2026-10-15T09:30:00.000Z",
    warrantyExpiry: "2027-10-15T09:30:00.000Z",
    status: "ACTIVE",
    repairHistory: [
      {
        date: "2026-11-20",
        center: "CareS — 117 Thái Hà, Hà Nội",
        issue: "Vệ sinh loa & kiểm tra pin định kỳ miễn phí Smember",
        resolution: "Hoàn tất miễn phí — Pin 100%, chống nước nguyên vẹn",
      },
    ],
  },
  {
    id: "war-2",
    imei: "352910089876543",
    serialNumber: "R5CW40S26ULT",
    productName: "Samsung Galaxy S26 Ultra 12GB 256GB",
    variantLabel: "256GB - Xám Titan",
    customerName: "Trần Thảo Vy",
    customerPhone: "0912345678",
    purchaseDate: "2026-06-05T14:00:00.000Z",
    warrantyExpiry: "2027-06-05T14:00:00.000Z",
    status: "ACTIVE",
    repairHistory: [],
  },
  {
    id: "war-3",
    imei: "356781020001122",
    serialNumber: "C02MBA4M416",
    productName: "Apple MacBook Air M4 13 inch 16GB 256GB",
    variantLabel: "16GB / 256GB - Bạc",
    customerName: "Phạm Anh Tuấn",
    customerPhone: "0903456789",
    purchaseDate: "2025-05-12T10:15:00.000Z",
    warrantyExpiry: "2026-05-12T10:15:00.000Z",
    status: "EXPIRED",
    repairHistory: [
      {
        date: "2026-02-18",
        center: "Điện Thoại Vui — 134 Nguyễn Thái Học, TP.HCM",
        issue: "Bảo dưỡng vệ sinh quạt & kiểm tra bàn phím",
        resolution: "Đã hoàn tất, tặng gói giảm 15% thay pin chính hãng",
      },
    ],
  },
];

// Bảng giá tham chiếu thu cũ đổi mới (cho AI Vision Trade-in chuẩn giá thị trường VN — đầy đủ alias & phân loại)
export interface TradeInPriceEntry {
  device: string;
  brand: string;
  deviceCategory: "phone" | "laptop" | "tablet";
  basePrice: number;
  bonusSubsidy: number;
  aliases?: string[];
}

export const TRADE_IN_BASE_PRICES: TradeInPriceEntry[] = [
  { device: "iPhone 17 Pro Max", brand: "Apple", deviceCategory: "phone", basePrice: 27_500_000, bonusSubsidy: 2_500_000, aliases: ["17 pro max", "ip 17 pro max", "ip17 pro max"] },
  { device: "iPhone 17 Pro", brand: "Apple", deviceCategory: "phone", basePrice: 22_800_000, bonusSubsidy: 2_000_000, aliases: ["17 pro", "ip 17 pro"] },
  { device: "iPhone 16 Pro Max", brand: "Apple", deviceCategory: "phone", basePrice: 21_000_000, bonusSubsidy: 2_000_000, aliases: ["16 pro max", "ip 16 pro max", "ip16 pro max"] },
  { device: "iPhone 16 Pro", brand: "Apple", deviceCategory: "phone", basePrice: 17_500_000, bonusSubsidy: 2_000_000, aliases: ["16 pro", "ip 16 pro"] },
  { device: "iPhone 16", brand: "Apple", deviceCategory: "phone", basePrice: 13_800_000, bonusSubsidy: 1_500_000, aliases: ["iphone 16 plus", "ip 16"] },
  { device: "iPhone 15 Pro Max", brand: "Apple", deviceCategory: "phone", basePrice: 16_200_000, bonusSubsidy: 2_000_000, aliases: ["15 pro max", "ip 15 pro max", "ip15 pro max"] },
  { device: "iPhone 15 Pro", brand: "Apple", deviceCategory: "phone", basePrice: 13_400_000, bonusSubsidy: 1_500_000, aliases: ["15 pro", "ip 15 pro"] },
  { device: "iPhone 15", brand: "Apple", deviceCategory: "phone", basePrice: 11_200_000, bonusSubsidy: 1_500_000, aliases: ["iphone 15 plus", "ip 15"] },
  { device: "iPhone 14 Pro Max", brand: "Apple", deviceCategory: "phone", basePrice: 11_800_000, bonusSubsidy: 1_500_000, aliases: ["14 pro max", "ip 14 pro max"] },
  { device: "iPhone 14 Pro", brand: "Apple", deviceCategory: "phone", basePrice: 10_200_000, bonusSubsidy: 1_200_000, aliases: ["14 pro", "ip 14 pro"] },
  { device: "iPhone 14", brand: "Apple", deviceCategory: "phone", basePrice: 8_200_000, bonusSubsidy: 1_000_000, aliases: ["iphone 14 plus", "ip 14"] },
  { device: "iPhone 13 Pro Max", brand: "Apple", deviceCategory: "phone", basePrice: 10_400_000, bonusSubsidy: 1_200_000, aliases: ["13 pro max", "ip 13 pro max"] },
  { device: "iPhone 13 Pro", brand: "Apple", deviceCategory: "phone", basePrice: 8_800_000, bonusSubsidy: 1_000_000, aliases: ["13 pro", "ip 13 pro"] },
  { device: "iPhone 13", brand: "Apple", deviceCategory: "phone", basePrice: 6_800_000, bonusSubsidy: 1_000_000, aliases: ["iphone 13 mini", "ip 13"] },
  { device: "iPhone 12 Pro Max", brand: "Apple", deviceCategory: "phone", basePrice: 7_200_000, bonusSubsidy: 1_000_000, aliases: ["12 pro max", "ip 12 pro max"] },
  { device: "iPhone 12", brand: "Apple", deviceCategory: "phone", basePrice: 5_000_000, bonusSubsidy: 800_000, aliases: ["iphone 12 pro", "ip 12"] },
  { device: "Samsung Galaxy S25 Ultra", brand: "Samsung", deviceCategory: "phone", basePrice: 20_500_000, bonusSubsidy: 3_000_000, aliases: ["galaxy s25 ultra", "s25 ultra"] },
  { device: "Samsung Galaxy S25 Plus", brand: "Samsung", deviceCategory: "phone", basePrice: 15_500_000, bonusSubsidy: 2_500_000, aliases: ["galaxy s25 plus", "s25 plus", "s25+"] },
  { device: "Samsung Galaxy S24 Ultra", brand: "Samsung", deviceCategory: "phone", basePrice: 14_800_000, bonusSubsidy: 2_500_000, aliases: ["galaxy s24 ultra", "s24 ultra"] },
  { device: "Samsung Galaxy S24", brand: "Samsung", deviceCategory: "phone", basePrice: 10_500_000, bonusSubsidy: 2_000_000, aliases: ["galaxy s24", "galaxy s24 plus", "s24", "s24 plus"] },
  { device: "Samsung Galaxy S23 Ultra", brand: "Samsung", deviceCategory: "phone", basePrice: 11_200_000, bonusSubsidy: 2_000_000, aliases: ["galaxy s23 ultra", "s23 ultra"] },
  { device: "Samsung Galaxy Z Fold7", brand: "Samsung", deviceCategory: "phone", basePrice: 21_500_000, bonusSubsidy: 4_000_000, aliases: ["galaxy z fold 7", "z fold 7", "z fold7", "fold 7", "fold7"] },
  { device: "Samsung Galaxy Z Fold6", brand: "Samsung", deviceCategory: "phone", basePrice: 17_200_000, bonusSubsidy: 3_500_000, aliases: ["galaxy z fold 6", "z fold 6", "z fold6", "fold 6"] },
  { device: "Samsung Galaxy Z Flip6", brand: "Samsung", deviceCategory: "phone", basePrice: 11_500_000, bonusSubsidy: 2_500_000, aliases: ["galaxy z flip 6", "z flip 6", "z flip6", "flip 6"] },
  { device: "Xiaomi 15 Ultra", brand: "Xiaomi", deviceCategory: "phone", basePrice: 16_500_000, bonusSubsidy: 2_000_000, aliases: ["15 ultra"] },
  { device: "Xiaomi 14T Pro", brand: "Xiaomi", deviceCategory: "phone", basePrice: 8_200_000, bonusSubsidy: 1_500_000, aliases: ["14t pro", "xiaomi 14"] },
  { device: "OPPO Find X8 Pro", brand: "OPPO", deviceCategory: "phone", basePrice: 14_200_000, bonusSubsidy: 2_000_000, aliases: ["find x8 pro", "find x8", "oppo find x8"] },
  { device: "iPad Pro M4", brand: "Apple", deviceCategory: "tablet", basePrice: 17_500_000, bonusSubsidy: 2_000_000, aliases: ["ipad pro m4 11", "ipad pro m4 13"] },
  { device: "iPad Air M2", brand: "Apple", deviceCategory: "tablet", basePrice: 11_000_000, bonusSubsidy: 1_500_000, aliases: ["ipad air m2", "ipad air 6", "ipad air m1"] },
  { device: "MacBook Pro M3", brand: "Apple", deviceCategory: "laptop", basePrice: 23_500_000, bonusSubsidy: 2_500_000, aliases: ["macbook pro 14 m3", "macbook pro m3"] },
  { device: "MacBook Air M3", brand: "Apple", deviceCategory: "laptop", basePrice: 16_000_000, bonusSubsidy: 2_000_000, aliases: ["macbook air 13 m3", "macbook air 15 m3"] },
  { device: "MacBook Air M2", brand: "Apple", deviceCategory: "laptop", basePrice: 12_500_000, bonusSubsidy: 1_500_000, aliases: ["macbook air 13 m2"] },
  { device: "MacBook Air M1", brand: "Apple", deviceCategory: "laptop", basePrice: 9_200_000, bonusSubsidy: 1_200_000, aliases: ["macbook air 13 m1"] },
];
