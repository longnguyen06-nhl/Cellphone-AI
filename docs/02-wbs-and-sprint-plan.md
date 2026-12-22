# 02. Cấu Trúc Phân Rã Công Việc (WBS) & Kế Hoạch Sprint Agile

## 1. Work Breakdown Structure (WBS)

```mermaid
flowchart TD
    Root["CellphoneS AI Project (1.0)"]
    Root --> W1["1.1 Quản trị & Phân tích"]
    Root --> W2["1.2 Hạ tầng & CSDL Dual-Mode"]
    Root --> W3["1.3 Storefront & Core E-Commerce"]
    Root --> W4["1.4 Hệ sinh thái 6 AI Khách hàng"]
    Root --> W5["1.5 Admin Dashboard & 4 AI Quản trị"]
    Root --> W6["1.6 Kiểm thử, Triển khai & Bảo vệ"]

    W1 --> W1a["Charter, WBS, SRS, Use Cases"]
    W1 --> W1b["Thiết kế Kiến trúc, ERD & UI Tokens"]

    W2 --> W2a["Next.js App Router + Tailwind"]
    W2 --> W2b["Prisma PostgreSQL/pgvector + Seed"]
    W2 --> W2c["Tầng AI Core (Gemini + Cache + Fallback)"]

    W3 --> W3a["Trang chủ, Danh mục, Flash Sale"]
    W3 --> W3b["Trang Chi tiết SKU, So sánh, Giỏ hàng"]
    W3 --> W3c["Checkout QR/COD, Smember, Bảo hành IMEI"]

    W4 --> W4a["AI Shopping Agent & Voice Tool Calling"]
    W4 --> W4b["Smart Compare + Fit Score + Spec Explainer"]
    W4 --> W4c["Vision Trade-in + Visual/Semantic Search"]
    W4 --> W4d["Review Intelligence + Smart Bundle/Support"]

    W5 --> W5a["CRUD Sản phẩm/Đơn hàng & KPI Dashboard"]
    W5 --> W5b["AI BI Analyst + Auto-Catalog SEO"]
    W5 --> W5c["AI Demand Forecast + Review Moderation/Promo"]

    W6 --> W6a["Integration & AI Edge-case Testing"]
    W6 --> W6b["Deploy Vercel + Neon & Demo Script"]
```

## 2. Lộ trình Agile / Scrum (6 Sprint — 6 Tuần)

| Sprint | Thời gian | Mục tiêu Sprint (Sprint Goal) | Sản phẩm bàn giao (Deliverables) |
|---|---|---|---|
| **Sprint 1** | Tuần 1 | Khởi tạo dự án, thiết kế CSDL & bộ tài liệu phân tích | Repo Next.js, `prisma/schema.prisma`, toàn bộ tài liệu `docs/01`–`04`, bộ Design Tokens CellphoneS. |
| **Sprint 2** | Tuần 2 | Hoàn thiện dữ liệu mẫu, Auth & Storefront Trang chủ / Chi tiết | Seed ~40 sản phẩm + biến thể SKU + 180+ review + đơn 6 tháng; Auth + Quick Demo Switcher; Trang chủ + PDP giống chuẩn CellphoneS. |
| **Sprint 3** | Tuần 3 | Hoàn thiện luồng mua sắm cốt lõi E-commerce | Giỏ hàng, Voucher, Smember giảm giá tự động, Checkout (COD + mô phỏng VNPay/MoMo QR), Tra cứu đơn, So sánh, Bảo hành IMEI. |
| **Sprint 4** | Tuần 4 | Triển khai 6 nhóm tính năng AI phía Khách hàng | AI Core (Gemini + Cache + Fallback), AI Shopping Agent/Voice, Fit Score & Smart Compare, Vision Trade-in, Semantic/Visual Search, Review Intelligence, Smart Bundle & Support. |
| **Sprint 5** | Tuần 5 | Triển khai Admin Dashboard & 4 nhóm AI Quản trị | Quản lý sản phẩm/đơn hàng, AI BI Analyst vẽ biểu đồ, AI Auto-Catalog SEO, AI Demand Forecasting, AI Review Moderation & Promo Generator. |
| **Sprint 6** | Tuần 6 | Kiểm thử tổng thể, tối ưu hiệu năng & chuẩn bị bảo vệ | Test Plan kết quả pass, tối ưu responsive/build production, hướng dẫn cài đặt DB & kịch bản demo bảo vệ. |

## 3. Phân công vai trò tiêu chuẩn (Áp dụng cho nhóm 3–4 thành viên hoặc 1 người + AI Copilot)
- **Product Owner / PM:** Chốt phạm vi, quản lý Backlog/Sprint, viết Charter/SRS/Risk/Demo Script.
- **Frontend Engineer:** Dựng giao diện chuẩn CellphoneS, responsive, biểu đồ Recharts, trải nghiệm tương tác AI Dock & Vision Trade-in.
- **Backend & Database Engineer:** Thiết kế Prisma PostgreSQL/`pgvector`, Dual-Mode Repository, Auth/RBAC, nghiệp vụ đơn hàng/Smember/IMEI.
- **AI Engineer:** Thiết kế Prompt có cấu trúc, Tool Calling, Vision Multimodal, thuật toán Fit Score, dự báo chuỗi thời gian & chống review ảo.
