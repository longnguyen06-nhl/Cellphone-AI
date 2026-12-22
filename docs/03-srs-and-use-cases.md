# 03. Đặc Tả Yêu Cầu Phần Mềm (SRS) & Use Cases

## 1. Tác nhân hệ thống (Actors)
1. **Khách vãng lai (Guest):** Xem sản phẩm, tìm kiếm ngữ nghĩa/hình ảnh, dùng AI tư vấn/so sánh/định giá thu cũ, thêm giỏ hàng, tra cứu đơn & bảo hành IMEI.
2. **Thành viên (Customer / Smember):** Toàn bộ quyền của Guest + hưởng ưu đãi giảm giá theo hạng (`S-New`, `S-Mem`, `S-VIP`), tích điểm sau mua, gửi đánh giá sản phẩm, xem lịch sử đơn hàng.
3. **Quản trị viên (Admin):** Toàn quyền quản lý danh mục sản phẩm, tồn kho, xử lý trạng thái đơn hàng và sử dụng bộ 4 công cụ AI Quản trị (BI Analyst, Auto-Catalog, Demand Forecast, Review Moderation/Promo).

## 2. Sơ đồ Use Case Tổng Quát

```mermaid
flowchart LR
    Guest(["Khách hàng / Smember"])
    Admin(["Quản trị viên"])
    Gemini(["Google Gemini AI API"])

    subgraph Storefront["Phân hệ Khách hàng (Storefront)"]
        UC1["UC01: Duyệt, lọc & xem chi tiết biến thể SKU"]
        UC2["UC02: Tìm kiếm Semantic & Visual Search AI"]
        UC3["UC03: Chat/Voice với AI Shopping Agent (Tool Calling)"]
        UC4["UC04: So sánh máy & Chấm điểm AI Fit Score"]
        UC5["UC05: Định giá Thu cũ đổi mới bằng ảnh (Vision AI)"]
        UC6["UC06: Xem tóm tắt Review & Phát hiện Review ảo"]
        UC7["UC07: Giỏ hàng, Smart Bundle, Trả góp & Checkout QR/COD"]
        UC8["UC08: Tra cứu đơn hàng, Bảo hành IMEI & AI Hỗ trợ kỹ thuật"]
    end

    subgraph Backoffice["Phân hệ Quản trị (Admin)"]
        UC9["UC09: Quản lý Sản phẩm, Tồn kho & Đơn hàng"]
        UC10["UC10: AI BI Analyst (Hỏi số liệu & vẽ biểu đồ)"]
        UC11["UC11: AI Auto-Catalog & SEO Copywriter"]
        UC12["UC12: AI Dự báo nhu cầu & Cảnh báo tồn kho"]
        UC13["UC13: AI Kiểm duyệt Review & Tạo Promo/Voucher"]
    end

    Guest --> UC1
    Guest --> UC2
    Guest --> UC3
    Guest --> UC4
    Guest --> UC5
    Guest --> UC6
    Guest --> UC7
    Guest --> UC8

    Admin --> UC9
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
    Admin --> UC13

    UC2 -.-> Gemini
    UC3 -.-> Gemini
    UC4 -.-> Gemini
    UC5 -.-> Gemini
    UC6 -.-> Gemini
    UC8 -.-> Gemini
    UC10 -.-> Gemini
    UC11 -.-> Gemini
    UC12 -.-> Gemini
    UC13 -.-> Gemini
```

## 3. Đặc tả yêu cầu chức năng trọng tâm

### FR-01: Quản lý Catalog & Biến thể SKU
- Hiển thị danh mục sản phẩm, thẻ Flash Sale có đồng hồ đếm ngược và tiến độ suất bán.
- Trang chi tiết cho phép chọn dung lượng (`Phiên bản`) và `Màu sắc`; giá bán, giá niêm yết, tiền trả góp/tháng và tồn kho theo chi nhánh tự cập nhật tức thì.

### FR-02: AI Shopping Agent & Voice Shopping
- Nhận đầu vào văn bản hoặc giọng nói tiếng Việt (Web Speech API).
- Kết nối trực tiếp dữ liệu kho thông qua **Tool Calling**: tìm máy theo ngân sách/hãng/nhu cầu, so sánh 2 máy, thêm trực tiếp biến thể vào giỏ hàng, kiểm tra mã voucher và tra cứu trạng thái đơn hàng.
- Trả về danh sách thẻ sản phẩm thật có nút bấm xem hoặc mua ngay (không bịa giá hoặc mẫu không tồn tại).

### FR-03: AI Smart Compare, Fit Score & Spec Explainer
- Tính điểm phù hợp (0–100%) theo 5 hồ sơ nhu cầu (*Gaming, Chụp ảnh, Pin trâu, Văn phòng, Sinh viên*).
- Giải thích thông số kỹ thuật sang ngôn ngữ dễ hiểu cho người không rành công nghệ.
- So sánh song song 2–3 sản phẩm và đưa ra bảng chấm điểm từng tiêu chí kèm kết luận chốt máy.

### FR-04: AI Vision Trade-in (Thu cũ đổi mới qua ảnh)
- Cho phép khách nhập tên máy cũ, dung lượng, % pin, mô tả tình trạng và tải ảnh mặt máy.
- Gemini Vision phân tích vết trầy xước/nứt vỡ, xếp loại ngoại hình (Loại 1–4), đề xuất giá thu cũ + trợ giá lên đời và tính ngay số tiền cần bù khi chọn máy mới.

### FR-05: AI Semantic & Visual Search
- Tìm kiếm bằng mô tả tự nhiên tiếng Việt (so khớp vector ngữ nghĩa + chấm điểm từ khóa thông số).
- Tải ảnh một thiết bị/phụ kiện để Gemini Vision nhận diện chủng loại/hãng/đặc điểm và gợi ý mẫu tương ứng đang bán.

### FR-06: AI Review Intelligence & Chống Review ảo
- Tóm tắt tất cả bình luận sản phẩm thành 3 phần: *Điểm khen*, *Điểm chê*, *Phù hợp với ai*.
- Chấm điểm cảm xúc theo 4 khía cạnh (*Pin, Camera, Hiệu năng, Màn hình*).
- Đánh giá điểm bất thường (`aiSpamScore`) dựa trên độ dài, lặp từ, dấu hiệu quảng cáo/seeding để gắn cờ cảnh báo review ảo.

### FR-07: AI Smart Bundle, Trả góp 0% & Trợ lý Hậu mãi
- Dựa trên `compatibilityProfile` (cổng sạc, chuẩn MagSafe, công suất tối đa, hệ sinh thái) để gợi ý đúng phụ kiện tương thích.
- Tính lịch trả góp 0% theo kỳ hạn và dùng AI tư vấn phương án phù hợp mức thu nhập hàng tháng.
- Hỗ trợ chẩn đoán lỗi phổ biến và hướng dẫn chuyển dữ liệu/bảo hành sau mua.

### FR-08: Bộ 4 công cụ AI Quản trị (Admin)
- **AI BI Analyst:** Dịch câu hỏi tiếng Việt của Admin thành dữ liệu tổng hợp từ DB thật và vẽ biểu đồ cột/đường/tròn kèm khuyến nghị hành động.
- **AI Auto-Catalog:** Sinh JSON thông số chuẩn, điểm nổi bật và mô tả SEO từ tên sản phẩm hoặc đoạn mô tả/ảnh bảng thông số.
- **AI Demand Forecasting:** Áp dụng Weighted Moving Average kết hợp hệ số xu hướng trên lịch sử đơn hàng 6 tháng để dự báo 30 ngày tới và cảnh báo nhập hàng.
- **AI Moderation & Promo:** Lọc nhanh review tiêu cực/spam toàn sàn và đề xuất chương trình Flash Sale/Voucher cho các mã tồn kho cao.

## 4. Yêu cầu phi chức năng (NFR)
- **Hiệu năng:** Các trang chính tải dưới 2 giây; các phân tích AI lặp lại được cache để phản hồi tức thì.
- **Độ tin cậy khi bảo vệ:** Khi không có `GEMINI_API_KEY` hoặc bị rate limit (HTTP 429), hệ thống tự động chuyển sang bộ thuật toán Heuristic/Deterministic Fallback thông minh, thông báo trạng thái minh bạch và không gây lỗi ứng dụng.
- **Bảo mật:** Mật khẩu băm bằng `bcryptjs`, phiên đăng nhập ký bằng HMAC-SHA256 trong HTTP-only cookie, API Admin kiểm tra quyền `ADMIN` ở server.
- **Tính khả chuyển dữ liệu:** Hỗ trợ chạy ngay ở chế độ Instant Local Store và chuyển mượt sang PostgreSQL Cloud (`pgvector`) chỉ bằng cách cấu hình `DATABASE_URL` trong `.env`.
