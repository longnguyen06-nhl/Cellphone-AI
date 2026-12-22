# 04. Kiến Trúc Hệ Thống, Mô Hình Dữ Liệu (ERD) & Luồng AI

## 1. Kiến trúc phân tầng (Layered Modular Architecture)

```mermaid
flowchart TB
    UI["Presentation Layer (Next.js App Router Pages + Tailwind Components)"]
    API["API & Action Layer (/api/products, /api/orders, /api/auth, /api/ai/*, /api/admin/*)"]
    SVC["Domain & AI Services (src/lib/ai/*, src/lib/algorithms/*, src/lib/auth.ts)"]
    REPO["Dual-Mode Data Repository (src/lib/data-store.ts)"]
    PRISMA["PostgreSQL + pgvector via Prisma (khi có DATABASE_URL)"]
    MEM["Instant Local Seed Store (khi chưa cấu hình DATABASE_URL)"]

    UI --> API
    API --> SVC
    SVC --> REPO
    REPO --> PRISMA
    REPO --> MEM
```

## 2. Mô hình thực thể quan hệ (ERD)

```mermaid
erDiagram
    User ||--o{ Order : places
    User ||--o{ Review : writes
    User ||--o{ TradeInEstimate : requests
    User ||--o{ AiChatSession : chats

    Category ||--o{ Product : contains
    Brand ||--o{ Product : manufactures
    Product ||--o{ ProductVariant : has
    Product ||--o{ Review : receives
    Product ||--o{ OrderItem : referenced_by

    Branch ||--o{ BranchInventory : holds
    ProductVariant ||--o{ BranchInventory : stocked_at
    Branch ||--o{ Order : fulfills

    Order ||--|{ OrderItem : includes
    ProductVariant ||--o{ OrderItem : purchased_as

    User {
        string id PK
        string email UK
        string name
        string role
        string smemberTier
        int smemberPoints
        int totalSpent
    }
    Product {
        string id PK
        string slug UK
        string name
        int basePrice
        int originalPrice
        boolean isFlashSale
        json specs
        json compatibilityProfile
        json embeddingVector
    }
    ProductVariant {
        string id PK
        string sku UK
        string storage
        string colorName
        int price
        int stockTotal
    }
    Order {
        string id PK
        string orderCode UK
        string paymentMethod
        string paymentStatus
        string orderStatus
        int totalAmount
    }
    Review {
        string id PK
        int rating
        string comment
        string aiSentiment
        float aiSpamScore
        boolean aiFlagged
    }
    TradeInEstimate {
        string id PK
        string deviceName
        int batteryHealth
        string aiGrade
        int estimatedValue
        int bonusSubsidy
    }
    WarrantyRecord {
        string id PK
        string imei UK
        string productName
        string status
        datetime warrantyExpiry
    }
    AiCache {
        string id PK
        string cacheKey UK
        string feature
        json payload
    }
```

## 3. Luồng tuần tự (Sequence Diagram) — AI Shopping Agent có Tool Calling

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant Dock as AI Agent Dock (UI)
    participant API as /api/ai/agent
    participant Tools as Catalog & Order Tools
    participant Gemini as Google Gemini API
    participant DB as Repository (PG / Local)

    User->>Dock: Hỏi bằng Text hoặc Voice ("15 triệu pin trâu chụp đẹp")
    Dock->>API: POST message + lịch sử hội thoại + giỏ hàng hiện tại
    API->>DB: Lấy danh sách sản phẩm rút gọn + vector semantic candidates
    API->>Gemini: Gửi System Prompt + ngữ cảnh kho thật + khai báo Tool actions
    Gemini-->>API: Trả lời JSON có cấu trúc (reply + productIds + suggestedAction)
    API->>Tools: Xác thực productIds thật & chuẩn bị action (add_to_cart / compare / track)
    Tools->>DB: Đọc giá chính xác & tồn kho hiện hành
    API-->>Dock: Trả về câu tư vấn + thẻ sản phẩm thật + nút thực thi nhanh
    Dock-->>User: Hiển thị thẻ máy khớp ngân sách & bấm thêm giỏ ngay
```

## 4. Kiến trúc Hybrid AI cho 10 nhóm tính năng
1. **Lớp Gemini API (`src/lib/ai/gemini.ts`):** Dùng SDK `@google/genai`, hỗ trợ JSON schema output, Multimodal Vision (ảnh base64 cho Trade-in, Visual Search và Auto-Catalog) và quản lý timeout/retry.
2. **Lớp Thuật toán nội bộ (`src/lib/ai/algorithms.ts`):**
   - **Fit Score Engine:** Chấm điểm đa tiêu chí (Chipset, RAM, Pin mAh, Camera MP/OIS, Màn hình Hz, Trọng lượng, Giá) cho 5 Persona.
   - **Semantic Scoring & Cosine Similarity:** So khớp ý định tự nhiên tiếng Việt (ngân sách, thương hiệu, tính năng, nhu cầu) kết hợp vector embedding khi có `pgvector`.
   - **Demand Forecasting Engine:** Phân tích dữ liệu đơn hàng 6 tháng bằng Weighted Moving Average + tuyến tính xu hướng để dự báo doanh thu & lượng bán 30 ngày tiếp theo.
   - **Spam/Fake Review Detector:** Tính điểm bất thường dựa trên mẫu câu seeding, mật độ ký tự/link, lặp nội dung, lệch giữa điểm sao và sắc thái từ khóa.
3. **Lớp Cache & Fallback (`src/lib/ai/cache.ts`):** Lưu kết quả phân tích AI theo `cacheKey` (TTL cấu hình được); nếu thiếu `GEMINI_API_KEY` hoặc gặp giới hạn tần suất API, tự động trả về phân tích chất lượng cao từ lớp thuật toán nội bộ kèm nhãn trạng thái minh bạch.
