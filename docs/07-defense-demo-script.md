# 07. Kịch Bản Demo Bảo Vệ (12 Phút) & Câu Hỏi Phản Biện

## 1. Kịch bản trình bày tối ưu điểm số (12 phút)

### Phút 0–2: Giới thiệu bài toán & Trải nghiệm Storefront chuẩn CellphoneS
- Mở trang chủ `/`: chỉ ra cấu trúc nhận diện CellphoneS (Header đỏ gradient `#d70018`, Sidebar 12 danh mục, Hero Slider, Flash Sale đếm ngược, kệ sản phẩm lọc theo nhu cầu & hãng).
- Bấm nút **Chuyển nhanh Demo** trên góc phải → chọn tài khoản **Khách hàng S-VIP** để thấy ngay ưu đãi Smember.

### Phút 2–5: Trình diễn cụm AI mua sắm (4 tính năng ấn tượng nhất)
1. **Semantic & Visual Search ngay trên thanh tìm kiếm đỏ:** Gõ *"điện thoại pin trâu chụp ảnh đẹp dưới 18 triệu"* hoặc bấm biểu tượng **Camera** tải 1 ảnh điện thoại để AI nhận diện máy tương ứng trong kho.
2. **AI Shopping Agent & Voice Shopping (Góc phải dưới):** Bấm nút Mic hoặc gõ *"So sánh iPhone 18 Pro với Galaxy S26 Ultra để chơi game, rồi thêm mẫu phù hợp hơn vào giỏ giúp mình"* → cho giảng viên thấy AI gọi công cụ **Tool Calling** lấy đúng giá kho thật và thêm thẳng vào giỏ hàng.
3. **Trang Chi tiết Sản phẩm (PDP):** Chuyển dung lượng/màu sắc → chỉ ra **AI Fit Score (5 hồ sơ nhu cầu)**, **AI Giải thích thông số**, **AI Tóm tắt Review + Cảnh báo review ảo** và khối **Mua kèm giá sốc (AI Smart Bundle đúng cổng sạc/công suất)**.

### Phút 5–7: Trình diễn AI Vision Trade-in & Luồng Checkout trọn vẹn
4. Vào `/thu-cu-doi-moi`: Chọn máy cũ, % pin, tải 1 ảnh mặt máy → **Gemini Vision** phân tích tình trạng trầy xước, xếp loại ngoại hình, định giá thu cũ và tính tiền bù lên đời.
5. Vào `/gio-hang` → áp mã voucher `CELLPHONESAI` + ưu đãi S-VIP → thanh toán mô phỏng **VNPay QR** → xem đơn vừa tạo tại `/tra-cuu-don-hang` và thử tra cứu IMEI tại `/bao-hanh`.

### Phút 7–10: Trình diễn Admin Dashboard & 4 công cụ AI Quản trị (Ăn điểm tuyệt đối!)
6. Bấm **Chuyển nhanh Demo → Quản trị viên (Admin)** và mở `/admin`:
   - **AI BI Analyst:** Gõ *"Phân tích doanh thu 6 tháng qua, nhóm hàng nào đóng góp lớn nhất và chi nhánh nào cần bổ sung tồn kho?"* → AI trả lời tiếng Việt kèm **biểu đồ Recharts dựng tức thì**.
   - **AI Auto-Catalog:** Nhập tên 1 máy mới → bấm **AI Tự điền thông số & SEO** → tự động đổ bảng specs JSON và bài mô tả chuẩn.
   - **AI Dự báo tồn kho 30 ngày:** Xem đường dự báo nhu cầu và danh sách SKU cảnh báo sắp cháy hàng / tồn chậm.
   - **AI Kiểm duyệt Review & Tạo Promo:** Xem danh sách review spam/ảo bị AI gắn cờ và bấm **AI Đề xuất Flash Sale/Voucher**.

### Phút 10–12: Trình bày quy trình quản trị dự án (`docs/`)
- Mở nhanh thư mục `docs/` giới thiệu Charter, WBS, 6 Sprint Agile, ERD, Kiến trúc Hybrid AI và Risk/Test Plan.

---

## 2. Bộ câu hỏi phản biện thường gặp & Cách trả lời ghi điểm

1. **Hỏi: "Nhóm dùng API LLM có bị coi là bọc ChatGPT không?"**
   - *Trả lời:* Không. Hệ thống áp dụng kiến trúc **Hybrid AI**: kết hợp Gemini Multimodal (Text/Vision/Tool Calling) với dữ liệu kho thật (Grounded RAG) và **4 bộ thuật toán nội bộ tự viết** (Fit Score đa tiêu chí theo Persona, Cosine Similarity tìm kiếm ngữ nghĩa, Weighted Moving Average dự báo nhu cầu 30 ngày và Heuristic chấm điểm review ảo). AI không trả lời chung chung mà trực tiếp truy vấn DB và thực thi hành động (thêm giỏ hàng, vẽ biểu đồ BI, kiểm duyệt đánh giá).

2. **Hỏi: "Nếu AI bịa giá hoặc tư vấn máy không có trong kho thì xử lý thế nào?"**
   - *Trả lời:* Chúng em áp dụng cơ chế **Server-Side Grounding & Validation**: mọi `productId` AI trả về đều được đối chiếu lại với Repository của hệ thống để lấy đúng giá bán, trạng thái tồn kho và link sản phẩm hiện hành.

3. **Hỏi: "Nếu gọi API tốn phí hoặc bị lỗi mạng/rate limit khi khách đông thì sao?"**
   - *Trả lời:* Hệ thống có 2 lớp bảo vệ: (1) Bảng `AiCache` lưu kết quả các phân tích dùng chung (Tóm tắt review, Fit Score, Dự báo tồn kho) để tái sử dụng không tốn lượt gọi API; (2) Tầng **Graceful Fallback** bằng thuật toán nội bộ giúp toàn bộ chức năng vẫn trả về kết quả hợp lệ ngay cả khi mất kết nối API.

4. **Hỏi: "Tại sao chọn Next.js Fullstack + PostgreSQL/pgvector thay vì tách nhiều microservice?"**
   - *Trả lời:* Theo tiêu chí môn Phát triển dự án CNTT về tối ưu nguồn lực và giảm rủi ro tích hợp trong khung 6 tuần, kiến trúc **Modular Monolith** trên Next.js giúp dùng chung TypeScript types từ DB đến UI, hỗ trợ streaming AI tốt, dễ deploy và `pgvector` cho phép lưu dữ liệu quan hệ lẫn vector tìm kiếm trên cùng 1 hệ quản trị CSDL.
