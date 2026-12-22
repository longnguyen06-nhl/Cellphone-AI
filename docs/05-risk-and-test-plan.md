# 05. Quản Lý Rủi Ro & Kế Hoạch Kiểm Thử (Risk & Test Plan)

## 1. Ma trận quản lý rủi ro dự án (Risk Register)

| Mã | Rủi ro | Mức ảnh hưởng | Khả năng | Biện pháp phòng ngừa & Xử lý (Mitigation) |
|---|---|---|---|---|
| **R01** | **AI bịa sản phẩm hoặc sai giá (Hallucination)** | Rất cao | Trung bình | Áp dụng Grounded RAG: AI chỉ được phép chọn `productId` từ danh sách kho thật truyền vào; giá & tồn kho luôn được Server đối chiếu lại từ DB trước khi trả về UI. |
| **R02** | **Hết quota / Rate-limit Gemini API (429) lúc bảo vệ** | Rất cao | Trung bình | Xây dựng lớp `AiCache` lưu kết quả các phân tích lặp lại (Review Summary, Fit Score, Forecast) + lớp Hybrid Fallback chạy bằng thuật toán nội bộ giúp giao diện luôn phản hồi mượt. |
| **R03** | **Phình phạm vi (Scope Creep) do web CellphoneS quá nhiều mục** | Cao | Cao | Chốt nguyên tắc chỉ xây nghiệp vụ E-commerce cốt lõi, lược bỏ trang tĩnh/ERP/cổng thanh toán thật để tập trung 100% chất lượng vào 10 nhóm AI. |
| **R04** | **Chưa kịp tạo PostgreSQL Cloud hoặc mạng phòng bảo vệ chặn DB** | Cao | Trung bình | Triển khai kiến trúc Dual-Mode Repository: có sẵn Prisma PostgreSQL/`pgvector` cho bản triển khai thật, đồng thời tự động chạy Instant Local Data Store nếu chưa cấu hình `DATABASE_URL`. |
| **R05** | **Tải ảnh lớn lên Vision Trade-in gây chậm** | Trung bình | Trung bình | Nén/resize ảnh phía client (Canvas <= 1024px JPEG) trước khi gửi base64 lên `/api/ai/trade-in` và `/api/ai/visual-search`. |

## 2. Kế hoạch kiểm thử (Test Plan)

### A. Kiểm thử nghiệp vụ E-commerce cốt lõi
| TC | Hạng mục | Bước thực hiện | Kết quả mong đợi |
|---|---|---|---|
| **TC-01** | Giao diện Trang chủ | Mở `/` trên desktop `1440px` và mobile `390px` | Hiển thị đúng Header đỏ `#d70018`, Sidebar 12 danh mục, Hero Slider, Flash Sale đếm ngược, Kệ sản phẩm không vỡ bố cục. |
| **TC-02** | Chuyển biến thể SKU | Mở trang chi tiết iPhone → đổi `256GB` sang `512GB` và đổi màu | Giá bán, giá trả góp/tháng, tồn kho chi nhánh và nhãn SKU cập nhật đồng bộ. |
| **TC-03** | Giỏ hàng, Smember & Voucher | Đăng nhập tài khoản `S-VIP`, thêm máy vào giỏ, nhập mã `CELLPHONESAI` | Tự động trừ ưu đãi Smember + trừ giảm giá Voucher, tổng tiền tính chính xác. |
| **TC-04** | Checkout QR & Tra đơn | Thanh toán qua mô phỏng `VNPAY_QR` → xác nhận → vào `/tra-cuu-don-hang` | Tạo mã đơn hàng `CPS-...`, trạng thái `PAID`, tra cứu lại hiển thị đủ sản phẩm. |
| **TC-05** | Tra cứu bảo hành IMEI | Vào `/bao-hanh`, nhập mã IMEI mẫu (`358912091234561`) | Hiển thị thông tin máy, ngày hết hạn bảo hành và lịch sử tiếp nhận. |

### B. Kiểm thử 10 Nhóm Tính Năng AI
| TC | Tính năng AI | Dữ liệu đầu vào kiểm thử | Kết quả mong đợi |
|---|---|---|---|
| **AI-01** | AI Shopping Agent & Voice | Nhập/nói: *"Tầm 15-20 triệu máy nào chụp ảnh đẹp, pin trâu, thêm giỏ giúp mình"* | Trả về sản phẩm thật trong kho dưới 20 triệu kèm nút **Thêm vào giỏ** hoạt động trực tiếp. |
| **AI-02** | Smart Compare & Fit Score | Chọn 2 flagship vào `/so-sanh`, chọn nhu cầu *Gaming* | Hiển thị Fit Score %, biểu đồ/bảng đối chiếu tiêu chí và khuyến nghị chọn máy cụ thể. |
| **AI-03** | Vision Trade-in | Vào `/thu-cu-doi-moi`, chọn iPhone 15 Pro Max, pin 88%, upload 1 ảnh máy | Trả về xếp loại ngoại hình (Loại 1–4), chi tiết đánh giá, giá thu cũ và tiền bù lên đời. |
| **AI-04** | Semantic & Visual Search | Gõ câu tự nhiên trên thanh tìm kiếm hoặc upload ảnh tai nghe/điện thoại | Trả về đúng nhóm sản phẩm tương đồng kèm giải thích lý do khớp ngữ nghĩa/ảnh. |
| **AI-05** | Review Intelligence | Mở trang chi tiết sản phẩm có lẫn review spam mẫu | Hiển thị tóm tắt Ưu/Nhược điểm, điểm 4 khía cạnh và đánh dấu cảnh báo bình luận spam/ảo. |
| **AI-06** | Smart Bundle & Support | Xem khối `Mua kèm giá sốc`, mở modal Trả góp 0%, hỏi lỗi nóng máy trong AI Chat | Gợi ý phụ kiện đúng cổng/công suất máy, gợi ý kỳ hạn hợp thu nhập và hướng dẫn khắc phục lỗi. |
| **AI-07** | Admin AI BI Analyst | Vào `/admin` → hỏi *"Doanh thu 6 tháng qua và top 5 máy bán chạy nhất?"* | Trả về câu phân tích tiếng Việt kèm biểu đồ Recharts dựng từ dữ liệu đơn hàng thật. |
| **AI-08** | Admin AI Auto-Catalog | Nhập tên máy mới hoặc dán thông số thô vào form tạo sản phẩm AI | Tự điền đầy đủ bảng thông số JSON, highlights và đoạn mô tả chuẩn SEO. |
| **AI-09** | Admin Demand Forecast | Mở tab *Dự báo tồn kho* trong `/admin` | Hiển thị biểu đồ dự báo 30 ngày tới và danh sách SKU cảnh báo cần nhập thêm/xả kho. |
| **AI-10** | Admin Moderation & Promo | Mở tab *Kiểm duyệt & Promo AI* trong `/admin` | Liệt kê các review bị gắn cờ spam/tiêu cực và sinh đề xuất mã Voucher/Flash Sale mới. |
