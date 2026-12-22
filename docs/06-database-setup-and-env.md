# 06. Hướng Dẫn Cấu Hình Biến Môi Trường & PostgreSQL Cloud (3 Phút)

> [!TIP]
> **Chạy ngay lập tức không cần chờ tạo Database:**
> Chỉ cần dán `GEMINI_API_KEY` vào file `.env` ở thư mục gốc `d:\CellphoneS\.env` rồi chạy `npm run dev`.
> Khi `DATABASE_URL` đang để trống, hệ thống tự kích hoạt **Instant Local Store** (đầy đủ 40+ sản phẩm, biến thể, 180+ review và dữ liệu đơn hàng 6 tháng) để bạn dùng ngay toàn bộ giao diện CellphoneS và 10 tính năng AI thật với Gemini!

---

## Bước 1: Điền `GEMINI_API_KEY` (Chạy AI thật ngay)
Mở file `d:\CellphoneS\.env` và điền key Google AI Studio của bạn:

```env
GEMINI_API_KEY="AIzaSy...key-cua-ban..."
GEMINI_MODEL="gemini-3.5-flash-lite"
AUTH_SECRET="cellphones-ai-secret-key"
```

Sau đó khởi chạy ứng dụng:
```powershell
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

---

## Bước 2: Khi nào sẵn sàng lưu PostgreSQL Cloud (`pgvector`) lâu dài

### Cách 1: Dùng Neon.tech (Khuyên dùng — Miễn phí, có sẵn `pgvector`)
1. Truy cập https://neon.tech và đăng nhập bằng GitHub hoặc Google.
2. Bấm **Create Project** → chọn Region gần Việt Nam nhất (ví dụ `AWS Asia Pacific (Singapore)`).
3. Copy chuỗi kết nối **Connection string** (dạng `postgresql://neondb_owner:...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`).
4. Dán vào file `.env`:
   ```env
   DATABASE_URL="postgresql://neondb_owner:...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
   ```
5. Mở SQL Editor trên Neon (tùy chọn để bật `pgvector` native):
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
6. Chạy 3 lệnh sau trong PowerShell tại `d:\CellphoneS` để đồng bộ schema và nạp dữ liệu mẫu:
   ```powershell
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

### Cách 2: Dùng Supabase (Miễn phí, có sẵn `pgvector`)
1. Truy cập https://supabase.com → tạo project mới tại Singapore.
2. Vào **Project Settings → Database → Connection string (URI)**.
3. Dán vào `DATABASE_URL` trong `.env` và chạy `npm run db:generate`, `npm run db:push`, `npm run db:seed`.

---

## Bước 3: Kiểm tra trạng thái kết nối Database & AI
Truy cập API kiểm tra nhanh: `http://localhost:3000/api/health`
- `dataMode: "postgresql"` khi đã kết nối PostgreSQL Cloud thành công (hoặc `"local-seed"` khi đang chạy chế độ không cần DB).
- `aiMode: "gemini-live"` khi `GEMINI_API_KEY` đã được nạp (hoặc `"hybrid-fallback"` khi chưa điền key).
