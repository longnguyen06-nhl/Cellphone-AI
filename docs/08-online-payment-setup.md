# 08. Hướng Dẫn Bật Thanh Toán Trực Tuyến 4-trong-1 (Plug-and-Play)

Hệ thống đã tích hợp sẵn **4 cổng thanh toán trực tuyến thật** với đầy đủ **ký số mật mã (`HMAC-SHA256` / `HMAC-SHA512`), Return URL, Server-to-Server IPN/Webhook, kiểm tra khớp số tiền & chống lặp giao dịch (idempotency)**.

> **Nguyên tắc Plug-and-Play:** Bạn **KHÔNG cần sửa bất kỳ dòng code nào**. Chỉ cần lấy API Key của **1 trong 4 cổng** dưới đây (hoặc gửi cho mình dán vào `.env`) rồi khởi động lại server — cả `/gio-hang` và `/admin` (Tab **Cổng Thanh toán**) sẽ tự động bật cổng đó lên trạng thái **Live / Sandbox** ngay lập tức!

---

## Tổng hợp Endpoint Webhook / IPN / Return đã dựng sẵn

Thay `<DOMAIN>` bằng URL công khai của bạn (VD: `https://cellphones-ai.vercel.app` hoặc URL `ngrok` khi test trên máy tính cá nhân — có thể copy 1 chạm trong trang `/admin` → tab **Cổng Thanh toán**):

| Cổng thanh toán | Chữ ký bảo mật | Webhook / IPN URL (Server-to-Server) | Return URL (Khách quay về) |
| :--- | :--- | :--- | :--- |
| **1. VietQR + SePay / Casso** | `Bearer` / `Apikey` Secret | `POST <DOMAIN>/api/payment/webhook` | *(Tự polling `/api/payment/status` mỗi 3s)* |
| **2. PayOS API v2** | `HMAC-SHA256` | `POST <DOMAIN>/api/payment/payos-webhook` | `GET <DOMAIN>/api/payment/payos-return` |
| **3. VNPay v2.1.0** | `HMAC-SHA512` | `GET <DOMAIN>/api/payment/vnpay-ipn` | `GET <DOMAIN>/api/payment/vnpay-return` |
| **4. Ví MoMo API v2** | `HMAC-SHA256` | `POST <DOMAIN>/api/payment/momo-ipn` | `GET <DOMAIN>/api/payment/momo-return` |

---

## Cổng 1: VietQR NAPAS 24/7 + SePay / Casso Auto-Webhook (Khuyên dùng — 0đ phí, chạy với STK cá nhân)

Phù hợp nhất để demo đồ án thật 100% bằng chính tài khoản ngân hàng cá nhân của bạn (MB, Vietcombank, Techcombank, BIDV, ACB, TPBank, VPBank...):

1. Điền thông tin tài khoản nhận tiền vào `.env`:
   ```env
   VIETQR_BANK_ID="MB"               # Mã ngân hàng: MB, VCB, TCB, BIDV, ACB, TPB, VPB...
   VIETQR_ACCOUNT_NO="0123456789"    # Số tài khoản nhận tiền thật của bạn
   VIETQR_ACCOUNT_NAME="NGUYEN VAN A"
   ```
2. Để **tự động nhảy `PAID` trong 3 giây** sau khi chuyển khoản thật:
   - Đăng ký miễn phí tại **https://sepay.vn** (hoặc **https://casso.vn**) và liên kết STK của bạn.
   - Dán Webhook URL: `https://<DOMAIN>/api/payment/webhook`
   - Đặt `API Key / Secret` rồi thêm vào `.env`:
     ```env
     PAYMENT_WEBHOOK_SECRET="chuoi-bi-mat-tu-sepay"
     ```
3. Khi khách quét VietQR chuyển đúng số tiền + nội dung `THANHTOAN CPS-...`, SePay bắn webhook → đơn tự động chuyển `PAID` & `CONFIRMED`.

---

## Cổng 2: PayOS API v2 (Miễn phí cá nhân — Sinh Link thanh toán & VietQR động chính chủ)

1. Đăng ký miễn phí tại **https://my.payos.vn**, tạo 1 Kênh thanh toán (liên kết STK cá nhân).
2. Lấy 3 khóa dán vào `.env`:
   ```env
   PAYOS_CLIENT_ID="your-client-id"
   PAYOS_API_KEY="your-api-key"
   PAYOS_CHECKSUM_KEY="your-checksum-key"
   ```
3. Trong Dashboard PayOS → mục **Webhook URL**, dán:
   `https://<DOMAIN>/api/payment/payos-webhook`
   *(Endpoint đã xử lý sẵn bản tin test ping `orderCode: 123` để PayOS xác thực Webhook xanh ngay lần đầu!)*

---

## Cổng 3: VNPay v2.1.0 Sandbox / Production (Thẻ ATM nội địa / Visa / VNPAY-QR)

1. Đăng ký Sandbox miễn phí tại **https://sandbox.vnpayment.vn/devreg/** (nhận `vnp_TmnCode` và `vnp_HashSecret` qua email trong 2 phút).
2. Điền vào `.env`:
   ```env
   VNP_TMN_CODE="YOUR_TMN_CODE"
   VNP_HASH_SECRET="YOUR_HASH_SECRET"
   VNP_URL="https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"
   ```
3. *(Tùy chọn cho môi trường Production/Sandbox có domain công khai)* Cấu hình IPN URL trên VNPay Portal:
   `https://<DOMAIN>/api/payment/vnpay-ipn`
4. **Thẻ test chính thức của VNPay Sandbox:**
   - Ngân hàng: **NCB**
   - Số thẻ: `9704198526191432198`
   - Tên chủ thẻ: `NGUYEN VAN A`
   - Ngày phát hành: `07/15`
   - Mã OTP: `123456`

---

## Cổng 4: Ví Điện Tử MoMo API v2 (Mở App MoMo / Quét QR MoMo)

1. Đăng ký tài khoản tại **https://developers.momo.vn** (Sandbox test) hoặc **https://business.momo.vn** (Production).
2. Điền 3 khóa vào `.env`:
   ```env
   MOMO_PARTNER_CODE="YOUR_PARTNER_CODE"
   MOMO_ACCESS_KEY="YOUR_ACCESS_KEY"
   MOMO_SECRET_KEY="YOUR_SECRET_KEY"
   MOMO_ENDPOINT="https://test-payment.momo.vn/v2/gateway/api/create"
   MOMO_REQUEST_TYPE="captureWallet"
   ```
   *(Lưu ý: MoMo v2 giới hạn mỗi giao dịch cá nhân từ `1.000đ` đến `50.000.000đ`. Với đơn trên 50 triệu, web sẽ tự thông báo nhẹ nhàng và giữ sẵn mã VietQR ngân hàng để khách quét ngay.)*

---

## Mẹo chạy Webhook thật ngay trên `localhost:3001` bằng ngrok

Nếu bạn chưa deploy lên Vercel mà muốn SePay / PayOS / VNPay / MoMo gọi được Webhook về máy tính cá nhân:
1. Chạy lệnh: `ngrok http 3001` (sẽ nhận được link `https://xxxx.ngrok-free.app`).
2. Dán link đó vào `.env`:
   ```env
   NEXT_PUBLIC_SITE_URL="https://xxxx.ngrok-free.app"
   ```
3. Khởi động lại server → mở `/admin` → Tab **Cổng Thanh toán (4-in-1)** để copy đúng URL công khai dán lên cổng thanh toán!
