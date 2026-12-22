# 01. Project Charter — Dự Án CellphoneS AI

## 1. Thông tin chung dự án
- **Tên dự án:** Hệ thống Thương mại Điện tử Công nghệ CellphoneS tích hợp Hệ sinh thái AI Toàn diện (**CellphoneS AI**)
- **Môn học:** Phát triển Dự án Công nghệ Thông tin
- **Loại hình sản phẩm:** Ứng dụng Web Fullstack thương mại điện tử công nghệ lấy AI làm trọng tâm (AI-First Tech Retail)
- **Thời gian thực hiện kế hoạch:** 6 tuần (6 Sprint Agile)

## 2. Bài toán kinh doanh & Lý do hình thành dự án
Thị trường bán lẻ thiết bị công nghệ (điện thoại, laptop, tablet, phụ kiện) tại Việt Nam có đặc thù:
1. **Quá tải thông số kỹ thuật (Spec Overload):** Người mua phổ thông khó phân biệt chip, tần số quét, công suất sạc hay sự khác biệt thực tế giữa các dòng máy cùng tầm giá.
2. **Đứt gãy trong quy trình tìm kiếm & tư vấn:** Bộ lọc truyền thống đòi hỏi khách phải hiểu rõ thông số thay vì đặt câu hỏi theo nhu cầu thực tế (*"15 triệu pin trâu chụp ảnh đẹp"*).
3. **Thiếu minh bạch khi Thu cũ đổi mới (Trade-in) và đánh giá sản phẩm:** Khách phải mang máy ra cửa hàng mới biết giá dự kiến; review trên sàn thương mại điện tử dễ lẫn bình luận seeding/spam.
4. **Áp lực vận hành cho quản trị viên:** Nhập liệu hàng trăm dòng thông số thủ công, theo dõi tồn kho và tổng hợp báo cáo kinh doanh mất nhiều thời gian.

**Giải pháp:** Xây dựng lại giao diện trải nghiệm quen thuộc chuẩn CellphoneS kết hợp **10 nhóm tính năng AI thực chiến** (6 phía Khách hàng + 4 phía Quản trị) chạy trên mô hình **Hybrid AI** (Google Gemini Multimodal API + Vector Search `pgvector` + thuật toán Scoring/Forecasting nội bộ).

## 3. Mục tiêu dự án (SMART)
- **Specific (Cụ thể):** Hoàn thiện đầy đủ luồng mua sắm cốt lõi chuẩn CellphoneS và 10 nhóm tính năng AI hoạt động end-to-end.
- **Measurable (Đo lường được):**
  - Danh mục seed tối thiểu 40 sản phẩm (nhiều biến thể SKU), 180+ đánh giá (có mẫu review ảo để kiểm chứng AI), dữ liệu đơn hàng 6 tháng.
  - 100% tính năng AI có tầng cache và cơ chế Fallback, đảm bảo thời gian phản hồi nhanh và không lỗi trắng màn hình khi demo.
- **Achievable (Khả thi):** Kiến trúc Next.js Fullstack + Prisma PostgreSQL (`pgvector`) + Dual-Mode Data Store cho phép phát triển tốc độ cao và dễ dàng kiểm thử.
- **Relevant (Phù hợp):** Giải quyết trực diện điểm nghẽn mua sắm công nghệ và nghiệp vụ quản trị bán lẻ.
- **Time-bound (Giới hạn thời gian):** Hoàn thành mã nguồn, kiểm thử và trọn bộ 7 tài liệu quản trị trong 6 tuần.

## 4. Phạm vi dự án (Project Scope)

### Trong phạm vi (In-Scope)
- **Giao diện Storefront chuẩn CellphoneS:** Header đỏ gradient, Sidebar 12 danh mục, Hero Slider, Flash Sale đếm ngược, Kệ sản phẩm lọc theo hãng/nhu cầu, Thẻ sản phẩm, Trang chi tiết 2 cột (biến thể dung lượng/màu sắc, bảng thông số, cửa hàng tồn kho, thanh mua nhanh nổi).
- **Luồng E-commerce cốt lõi:** Giỏ hàng, Voucher, ưu đãi Smember, Checkout (COD + mô phỏng QR VNPay/MoMo), Tra cứu đơn hàng, So sánh máy, Tính trả góp 0%, Tra cứu bảo hành IMEI, Đăng nhập/Đăng ký + phân quyền Customer/Admin.
- **6 Nhóm AI Khách hàng:** AI Shopping Agent & Voice Shopping (Tool Calling), AI Smart Compare & Fit Score, AI Vision Trade-in (định giá máy cũ qua ảnh), AI Semantic & Visual Search, AI Review Intelligence & Lọc review ảo, AI Smart Bundle + Tư vấn trả góp + Trợ lý hậu mãi.
- **4 Nhóm AI Quản trị:** AI BI Analyst (hỏi-đáp số liệu & vẽ biểu đồ), AI Auto-Catalog & SEO Copywriter, AI Dự báo nhu cầu & tồn kho 30 ngày, AI Giám sát review & Gợi ý chiến dịch khuyến mãi.

### Ngoài phạm vi (Out-of-Scope)
- Tích hợp cổng thanh toán tiền thật (VNPay/MoMo Production) và hợp đồng tín dụng ngân hàng thực tế.
- Gửi SMS OTP thật hoặc kết nối API đơn vị vận chuyển ngoài (GHTK/GHN).
- Hệ thống ERP kế toán, xuất hóa đơn điện tử thuế thật và quản lý nhân sự chi nhánh.

## 5. Các bên liên quan (Stakeholders)
| Vai trò | Trách nhiệm / Kỳ vọng |
|---|---|
| **Giảng viên hướng dẫn / Hội đồng chấm** | Đánh giá quy trình quản trị dự án, tính logic kiến trúc, chiều sâu thuật toán AI và độ hoàn thiện bản demo. |
| **Khách hàng (Người mua công nghệ)** | Tìm được máy phù hợp nhanh, so sánh rõ ràng, định giá thu cũ minh bạch, đặt hàng thuận tiện. |
| **Quản trị viên (Admin / Quản lý cửa hàng)** | Nhập liệu sản phẩm nhanh bằng AI, nắm bắt doanh thu/tồn kho tức thì qua chat BI, kiểm soát chất lượng đánh giá. |
| **Đội phát triển dự án** | Phân tích, thiết kế, lập trình, kiểm thử và chuẩn hóa tài liệu bàn giao. |
