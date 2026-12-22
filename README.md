# CellphoneS AI — Hệ Thống Bán Lẻ Công Nghệ Tích Hợp 10 Nhóm Tính Năng AI

> Sản phẩm học tập phục vụ **Bài tập lớn môn Phát triển Dự án Công nghệ Thông tin** — mô phỏng giao diện chuẩn `cellphones.com.vn` kết hợp hệ sinh thái **Hybrid AI** (Google Gemini Multimodal API với cơ chế tự động chuyển 4 model dự phòng + PostgreSQL/`pgvector` hoặc Local Atomic Store `.data/store.json` + Thuật toán Scoring, Guardrails & Forecasting nội bộ + Hệ thống Thanh toán trực tuyến 4-in-1).

## Điểm nổi bật: 10 Nhóm Tính Năng AI Trọng Tâm

### Phía Khách Hàng (Storefront — 6 Nhóm AI)
1. **AI Shopping Agent & Voice Shopping (`S-Ant AI`):** Chat & giọng nói tiếng Việt đa lượt có **Tool Calling** nối kho hàng thật (tư vấn theo ngân sách, tự thêm vào giỏ, so sánh, áp mã giảm giá, tra đơn hàng, tra bảo hành IMEI, từ chối câu hỏi lệch chủ đề & prompt injection).
2. **AI Smart Compare & Fit Score (`/so-sanh` & trang chi tiết):** Chấm điểm độ phù hợp (%) cho 5 nhu cầu (*Gaming, Camera, Pin trâu, Văn phòng, Sinh viên*), giải thích thông số đời thực và đưa kết luận chốt máy.
3. **AI Vision Trade-in (`/thu-cu-doi-moi`):** Upload ảnh máy cũ + % pin → Gemini Vision kiểm tra ảnh hợp lệ (tự chặn ảnh phi công nghệ), phân tích vết trầy xước màn hình/viền/camera, xếp loại (Loại 1–4), định giá thu cũ và tính tiền bù lên đời.
4. **AI Semantic & Visual Search (`/tim-kiem` & nút Camera trên thanh tìm kiếm):** Tìm bằng mô tả ngôn ngữ tự nhiên tiếng Việt hoặc tải ảnh sản phẩm (không cần gõ chữ) để AI nhận diện mẫu tương đồng trong kho.
5. **AI Review Intelligence & Chống Review Ảo (Trang chi tiết sản phẩm):** Tóm tắt Ưu/Nhược điểm, chấm điểm 4 khía cạnh theo đúng loại sản phẩm và tự động gắn cờ bình luận spam/seeding.
6. **AI Smart Bundle, Cố Vấn Trả Góp 0% & Hỗ Trợ Hậu Mãi:** Chọn phụ kiện tương thích đúng hệ sinh thái/công suất sạc, tư vấn kỳ hạn trả góp 0% an toàn theo thu nhập và chẩn đoán sự cố cơ bản.

### Phía Quản Trị (`/admin` — 4 Nhóm AI Doanh Nghiệp + Thanh toán 4-in-1)
7. **AI BI Analyst:** Hỏi đáp số liệu kinh doanh bằng tiếng Việt và tự động vẽ biểu đồ Recharts (Line/Bar/Pie) từ dữ liệu đơn hàng thực tế (có guardrail chặn câu hỏi ngoài phạm vi BI).
8. **AI Auto-Catalog & SEO Copywriter:** Dán tên máy/ghi chú thô/ảnh bảng thông số → AI tự bóc tách JSON thông số và viết bài chuẩn SEO để đăng bán 1 chạm (kèm Live Edit & xóa SKU).
9. **AI Dự Báo Nhu Cầu & Cảnh Báo Tồn Kho:** Mô hình Weighted Moving Average + Trend dự báo 30 ngày tới và cảnh báo SKU sắp hết hàng / hàng tồn cao.
10. **AI Kiểm Duyệt Review & Tạo Chiến Dịch Promo:** Tách bạch review spam cần gỡ vs review 1–2★ cần CSKH, đề xuất 3 mã Voucher hợp lệ phát hành & bật/tắt/xóa trực tiếp.
- **Cổng Thanh toán Trực tuyến 4-in-1 (Plug-and-Play):** Hỗ trợ **VietQR + SePay/Casso**, **PayOS v2**, **VNPay v2.1.0**, **MoMo v2** kèm xác thực chữ ký HMAC/SHA256, đối soát tự động, tự cộng điểm Smember và tự kích hoạt Bảo hành điện tử IMEI.

## Cấu trúc Thư mục Dự án (Clean Modular Architecture)

```text
CellphoneS/
├── docs/                           # 8 tài liệu môn Phát triển Dự án CNTT (01 → 08)
├── prisma/                         # schema.prisma & seed.ts (PostgreSQL / pgvector)
├── public/images/                  # Ảnh sản phẩm, banner và mascot Smember local
└── src/
    ├── app/                        # Next.js 15 App Router (Trang giao diện + REST API)
    │   ├── api/
    │   │   ├── ai/                 # 7 API routes phục vụ 10 tính năng AI
    │   │   ├── payment/            # 10 API routes cho 4 cổng thanh toán + webhook/status
    │   │   └── products/, orders/, auth/, vouchers/, reviews/, warranty/, trade-in/, newsletter/, health/
    │   ├── admin/                  # Shell trung tâm quản trị (6 tab)
    │   ├── gio-hang/               # Luồng Giỏ hàng & Thanh toán 2 bước chuẩn CellphoneS
    │   ├── dang-nhap/              # Đăng nhập & Đăng ký Smember (S-Student / S-Business)
    │   ├── san-pham/[slug]/        # Trang chi tiết sản phẩm
    │   └── tim-kiem/, so-sanh/, thu-cu-doi-moi/, bao-hanh/, tra-cuu-don-hang/
    ├── components/
    │   ├── admin/                  # 6 component tab Admin + types dùng chung
    │   ├── ai/                     # AiAgentDock.tsx (S-Ant AI) & VisualSearchModal.tsx
    │   ├── cart/                   # OrderSuccessView, CartItemsStep, PaymentMethodModal, OnlineGatewayModal
    │   ├── product/                # ProductAiFitCard, ProductReviewsSection, ProductSpecsModal, ProductInstallmentModal
    │   └── Header, Footer, SiteShell, AppProvider, HomeClient, ProductCard, ProductDetailClient
    ├── data/                       # seed-catalog.ts (39 SKU, 19 hãng), seed-extras.ts, cellphones-media.ts
    ├── lib/
    │   ├── ai/
    │   │   ├── gemini.ts           # Gemini SDK client + tự động failover 4 model Flash khi chạm 429
    │   │   ├── algorithms.ts       # Guardrails, Fit Score, Semantic Rank, Bundle, Spam, Trade-in, Forecast
    │   │   ├── cache.ts            # Tầng cache AI thông minh theo chữ ký dữ liệu
    │   │   └── services/           # 10 module AI độc lập (shopping-agent, smart-compare, vision-trade-in, ...)
    │   ├── payment/gateway.ts      # Tích hợp 4 cổng thanh toán (VietQR/SePay, PayOS, VNPay, MoMo)
    │   ├── store/                  # Tầng dữ liệu phân miền (state, catalog, reviews, vouchers, orders, customers)
    │   └── data-store.ts, prisma.ts, auth.ts, care-packages.ts, format.ts
    └── types/index.ts              # Tập trung toàn bộ TypeScript interfaces
```

## Chạy nhanh trong 1 phút (Chưa cần cài Database)
1. Mở file `.env` và dán `GEMINI_API_KEY` của bạn (xem mẫu tại `.env.example`).
2. Cài đặt & chạy:
   ```powershell
   npm install
   npm run build
   npm run start -- -p 3001
   ```
   *(Hoặc `npm run dev` để chạy chế độ phát triển)*
3. Mở trình duyệt tại `http://localhost:3001`:
   - Khi chưa điền `DATABASE_URL`, ứng dụng tự chạy chế độ **Instant Local Store** lưu bền vững xuống đĩa (`.data/store.json` — tắt mở server vẫn giữ nguyên đơn hàng, tồn kho, bảo hành IMEI, voucher, đánh giá) và **gọi Gemini API thật ngay lập tức**.
   - Khi muốn nối PostgreSQL Cloud (`Neon.tech` / `Supabase` + `pgvector`), xem [`docs/06-database-setup-and-env.md`](docs/06-database-setup-and-env.md).
   - Khi muốn bật thanh toán nhận tiền thật, xem [`docs/08-online-payment-setup.md`](docs/08-online-payment-setup.md) hoặc tab **Cổng Thanh toán (4-in-1)** trong `/admin`.

## Tài khoản Demo nhanh (Mật khẩu: `123456`)
- **Khách hàng S-VIP (Giảm 3% Smember):** `svip@cellphones.vn` / `0901234567`
- **Khách hàng S-Mem (Giảm 2% Smember):** `smem@cellphones.vn` / `0912345678`
- **Quản trị viên (Mở `/admin` AI Hub):** `admin@cellphones.vn`
- *(Hoặc bấm nút **Chuyển nhanh Demo** ngay trên góc phải thanh Header)*

## Tài liệu môn Phát triển Dự án CNTT (`docs/`)
- `docs/01-project-charter.md` — Project Charter & Phạm vi dự án
- `docs/02-wbs-and-sprint-plan.md` — WBS & Kế hoạch Agile 6 Sprint
- `docs/03-srs-and-use-cases.md` — Đặc tả SRS & Sơ đồ Use Case
- `docs/04-architecture-and-erd.md` — Kiến trúc Hệ thống, ERD & Luồng AI
- `docs/05-risk-and-test-plan.md` — Quản lý Rủi ro & Kế hoạch Kiểm thử
- `docs/06-database-setup-and-env.md` — Hướng dẫn gắn PostgreSQL Cloud (`pgvector`) & `.env`
- `docs/07-defense-demo-script.md` — Kịch bản Demo 12 phút & Bộ câu hỏi phản biện
- `docs/08-online-payment-setup.md` — Hướng dẫn cắm key 4 cổng Thanh toán Trực tuyến (VietQR/SePay, PayOS, VNPay, MoMo)
