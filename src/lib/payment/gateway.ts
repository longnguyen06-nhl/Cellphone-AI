import crypto from "crypto";

// ==============================================================================
// UNIFIED 4-GATEWAY ONLINE PAYMENT ENGINE (Plug-and-Play via .env)
// 1. VietQR + SePay / Casso Auto-Webhook
// 2. PayOS API v2 (Dynamic VietQR + Payment Link + HMAC-SHA256 Webhook)
// 3. VNPay v2.1.0 (HMAC-SHA512 Payment URL + Return URL + Server-to-Server IPN)
// 4. MoMo API v2 (HMAC-SHA256 Wallet/QR + Redirect Return + Server-to-Server IPN)
// ==============================================================================

export interface VietQrInfo {
  bankId: string;
  accountNo: string;
  accountName: string;
  amount: number;
  orderCode: string;
  qrImageUrl: string;
  isCustomAccount: boolean;
}

export interface PayosPaymentSession {
  checkoutUrl: string;
  qrCode: string;
  paymentLinkId: string;
  payosOrderCode: number;
  accountNumber?: string;
  accountName?: string;
  bin?: string;
  amount: number;
}

export interface MomoPaymentSession {
  payUrl: string;
  qrCodeUrl?: string;
  deeplink?: string;
  requestId: string;
  momoOrderId: string;
  amount: number;
}

export interface PaymentGatewayStatus {
  id: "vietqr_sepay" | "payos" | "vnpay" | "momo";
  name: string;
  configured: boolean;
  mode: "live" | "sandbox" | "demo";
  summary: string;
  requiredEnv: { key: string; set: boolean; hint: string }[];
  webhookPath: string;
  returnPath?: string;
}

// Global bounded map linking PayOS numeric orderCode -> CellphoneS CPS-YYYYMM-XXXX orderCode
const globalPay = globalThis as unknown as { __cpsPayosMap?: Map<number, string> };
function getPayosOrderMap(): Map<number, string> {
  if (!globalPay.__cpsPayosMap) {
    globalPay.__cpsPayosMap = new Map<number, string>();
  }
  return globalPay.__cpsPayosMap;
}

export function registerPayosOrderMapping(numericCode: number, cpsOrderCode: string): void {
  const map = getPayosOrderMap();
  map.set(numericCode, cpsOrderCode);
  while (map.size > 500) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function resolveCpsOrderCodeFromPayos(numericCode: number, description?: string): string | null {
  const mapped = getPayosOrderMap().get(numericCode);
  if (mapped) return mapped;
  if (description) {
    const m = description.match(/CPS-?(\d{6})-?(\d{4,6})/i);
    if (m) return `CPS-${m[1]}-${m[2]}`;
  }
  // Fallback reconstruct from deterministic format YYYYMM + seq (e.g., 2026121042 -> CPS-202612-1042)
  const str = String(numericCode);
  if (/^20\d{8,10}$/.test(str)) {
    return `CPS-${str.slice(0, 6)}-${str.slice(6)}`;
  }
  return null;
}

export function derivePayosNumericOrderCode(cpsOrderCode: string): number {
  const digits = cpsOrderCode.replace(/\D/g, "");
  // CPS-202612-1042 -> 2026121042 (always safe integer < 9e15, <= 12 digits)
  if (digits.length >= 8 && digits.length <= 12) {
    return Number(digits);
  }
  return Number(String(Date.now()).slice(-10));
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || "").toLowerCase(), "utf-8");
  const bufB = Buffer.from(String(b || "").toLowerCase(), "utf-8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeVnpayIp(req?: Request): string {
  const raw =
    req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req?.headers.get("x-real-ip")?.trim() ||
    "";
  const cleaned = raw.replace(/^::ffff:/i, "");
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(cleaned)) {
    return cleaned;
  }
  return "127.0.0.1";
}

export function getPublicOrigin(req: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // ignore invalid env URL
    }
  }
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost}`;
  }
  return new URL(req.url).origin;
}

// ==============================================================================
// 1. VIETQR + SEPAY / CASSO
// ==============================================================================
export function isVietQrCustomConfigured(): boolean {
  return Boolean(process.env.VIETQR_ACCOUNT_NO?.trim());
}

export function isSepayWebhookConfigured(): boolean {
  return Boolean(process.env.PAYMENT_WEBHOOK_SECRET?.trim());
}

export function buildVietQrPayment(orderCode: string, amount: number): VietQrInfo {
  const bankId = (process.env.VIETQR_BANK_ID || "MB").trim().toUpperCase();
  const accountNo = (process.env.VIETQR_ACCOUNT_NO || "0399999999").trim();
  const accountName = (process.env.VIETQR_ACCOUNT_NAME || "CELLPHONES AI DEMO").trim().toUpperCase();
  const safeAmount = Math.max(2000, Math.round(amount));
  const addInfo = encodeURIComponent(`THANHTOAN ${orderCode}`);
  const encodedName = encodeURIComponent(accountName);

  return {
    bankId,
    accountNo,
    accountName,
    amount: safeAmount,
    orderCode,
    qrImageUrl: `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png?amount=${safeAmount}&addInfo=${addInfo}&accountName=${encodedName}`,
    isCustomAccount: isVietQrCustomConfigured(),
  };
}

// ==============================================================================
// 2. VNPAY v2.1.0 (HMAC-SHA512)
// ==============================================================================
export function isVnpayConfigured(): boolean {
  return Boolean(process.env.VNP_TMN_CODE?.trim() && process.env.VNP_HASH_SECRET?.trim());
}

function formatVnpDate(date: Date): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${vn.getUTCFullYear()}${pad(vn.getUTCMonth() + 1)}${pad(vn.getUTCDate())}` +
    `${pad(vn.getUTCHours())}${pad(vn.getUTCMinutes())}${pad(vn.getUTCSeconds())}`
  );
}

function sortAndEncodeVnpParams(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k.startsWith("vnp_") && params[k] !== "" && params[k] !== undefined)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k]).replace(/%20/g, "+")}`)
    .join("&");
}

export function buildVnpayPaymentUrl(input: {
  orderCode: string;
  amount: number;
  returnUrl: string;
  ipAddr?: string;
}): string | null {
  if (!isVnpayConfigured()) return null;
  const roundedAmount = Math.round(input.amount);
  if (!Number.isFinite(roundedAmount) || roundedAmount < 5_000) return null;

  const tmnCode = process.env.VNP_TMN_CODE!.trim();
  const hashSecret = process.env.VNP_HASH_SECRET!.trim();
  const vnpUrl =
    process.env.VNP_URL?.trim() || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";

  const now = new Date();
  const expire = new Date(now.getTime() + 15 * 60 * 1000);

  const retrySuffix = crypto.randomBytes(2).toString("hex");
  const params: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Locale: "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: `${input.orderCode}_${retrySuffix}`,
    vnp_OrderInfo: `Thanh toan don hang ${input.orderCode} tai CellphoneS`,
    vnp_OrderType: "other",
    vnp_Amount: String(roundedAmount * 100),
    vnp_ReturnUrl: input.returnUrl,
    vnp_IpAddr: input.ipAddr || "127.0.0.1",
    vnp_CreateDate: formatVnpDate(now),
    vnp_ExpireDate: formatVnpDate(expire),
  };

  const signData = sortAndEncodeVnpParams(params);
  const secureHash = crypto
    .createHmac("sha512", hashSecret)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex");

  return `${vnpUrl}?${signData}&vnp_SecureHash=${secureHash}`;
}

export function verifyVnpaySignature(searchParams: URLSearchParams): {
  valid: boolean;
  responseCode: string;
  transactionStatus: string;
  orderCode: string;
  amount: number;
  transactionNo: string;
} {
  const hashSecret = process.env.VNP_HASH_SECRET?.trim() || "";
  const receivedHash = searchParams.get("vnp_SecureHash") || "";
  const responseCode = searchParams.get("vnp_ResponseCode") || "";
  const transactionStatus = searchParams.get("vnp_TransactionStatus") || "";
  const rawTxnRef = searchParams.get("vnp_TxnRef") || "";
  const matchedOrder = rawTxnRef.match(/CPS-?(\d{6})-?(\d{4,6})/i);
  const orderCode = matchedOrder ? `CPS-${matchedOrder[1]}-${matchedOrder[2]}` : rawTxnRef;
  const transactionNo = searchParams.get("vnp_TransactionNo") || "";
  const rawAmount = Number(searchParams.get("vnp_Amount") || 0);
  const amount = Number.isFinite(rawAmount) ? rawAmount / 100 : 0;

  if (!hashSecret || !receivedHash) {
    return { valid: false, responseCode, transactionStatus, orderCode, amount, transactionNo };
  }

  const params: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    if (
      key.startsWith("vnp_") &&
      key !== "vnp_SecureHash" &&
      key !== "vnp_SecureHashType" &&
      value !== ""
    ) {
      params[key] = value;
    }
  });

  const signData = sortAndEncodeVnpParams(params);
  const expectedHash = crypto
    .createHmac("sha512", hashSecret)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex");

  return {
    valid: timingSafeHexEqual(expectedHash, receivedHash),
    responseCode,
    transactionStatus,
    orderCode,
    amount,
    transactionNo,
  };
}

// ==============================================================================
// 3. PAYOS API v2 (HMAC-SHA256 Payment Link + Dynamic VietQR + Webhook)
// ==============================================================================
export function isPayosConfigured(): boolean {
  return Boolean(
    process.env.PAYOS_CLIENT_ID?.trim() &&
      process.env.PAYOS_API_KEY?.trim() &&
      process.env.PAYOS_CHECKSUM_KEY?.trim()
  );
}

function sortObjDeep(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.keys(obj)
    .sort()
    .reduce<Record<string, unknown>>((acc, key) => {
      const val = obj[key];
      if (val && typeof val === "object" && !Array.isArray(val)) {
        acc[key] = sortObjDeep(val as Record<string, unknown>);
      } else {
        acc[key] = val;
      }
      return acc;
    }, {});
}

export function buildPayosDataString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .map((key) => {
      let val = data[key];
      if (val === null || val === undefined || val === "undefined" || val === "null") {
        val = "";
      } else if (Array.isArray(val)) {
        val = JSON.stringify(
          val.map((item) =>
            item && typeof item === "object" && !Array.isArray(item)
              ? sortObjDeep(item as Record<string, unknown>)
              : item
          )
        );
      } else if (typeof val === "object") {
        val = JSON.stringify(sortObjDeep(val as Record<string, unknown>));
      }
      return `${key}=${String(val)}`;
    })
    .join("&");
}

export function signPayosPayload(data: Record<string, unknown>, checksumKey?: string): string {
  const key = (checksumKey ?? process.env.PAYOS_CHECKSUM_KEY ?? "").trim();
  const dataStr = buildPayosDataString(data);
  return crypto.createHmac("sha256", key).update(dataStr, "utf-8").digest("hex");
}

export function verifyPayosWebhookSignature(
  data: Record<string, unknown>,
  receivedSignature: string
): boolean {
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY?.trim() || "";
  if (!checksumKey || !receivedSignature) return false;
  const expected = signPayosPayload(data, checksumKey);
  return timingSafeHexEqual(expected, receivedSignature);
}

export async function createPayosPaymentLink(input: {
  orderCode: string;
  amount: number;
  returnUrl: string;
  cancelUrl: string;
  buyerName?: string;
  buyerPhone?: string;
  buyerEmail?: string;
}): Promise<{ session: PayosPaymentSession | null; error?: string }> {
  if (!isPayosConfigured()) return { session: null };

  const roundedAmount = Math.round(input.amount);
  if (!Number.isFinite(roundedAmount) || roundedAmount < 2_000) {
    return { session: null, error: "PayOS yêu cầu số tiền tối thiểu 2.000đ" };
  }

  const clientId = process.env.PAYOS_CLIENT_ID!.trim();
  const apiKey = process.env.PAYOS_API_KEY!.trim();
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY!.trim();
  const apiBase = (process.env.PAYOS_API_BASE || "https://api-merchant.payos.vn").replace(/\/$/, "");

  const numericCode = derivePayosNumericOrderCode(input.orderCode);
  registerPayosOrderMapping(numericCode, input.orderCode);

  // PayOS giới hạn description tối đa 25 ký tự (TT CPS-202612-1042 = 18 ký tự!)
  const description = `TT ${input.orderCode}`.slice(0, 25);
  const expiredAt = Math.floor(Date.now() / 1000) + 15 * 60;

  const signature = signPayosPayload(
    {
      amount: roundedAmount,
      cancelUrl: input.cancelUrl,
      description,
      orderCode: numericCode,
      returnUrl: input.returnUrl,
    },
    checksumKey
  );

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(`${apiBase}/v2/payment-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": clientId,
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        orderCode: numericCode,
        amount: roundedAmount,
        description,
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail,
        buyerPhone: input.buyerPhone,
        returnUrl: input.returnUrl,
        cancelUrl: input.cancelUrl,
        expiredAt,
        signature,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = (await res.json().catch(() => ({}))) as {
      code?: string;
      desc?: string;
      data?: {
        checkoutUrl?: string;
        qrCode?: string;
        paymentLinkId?: string;
        orderCode?: number;
        accountNumber?: string;
        accountName?: string;
        bin?: string;
        amount?: number;
      };
    };

    if (res.ok && json.code === "00" && json.data?.checkoutUrl) {
      return {
        session: {
          checkoutUrl: json.data.checkoutUrl,
          qrCode: json.data.qrCode || "",
          paymentLinkId: json.data.paymentLinkId || "",
          payosOrderCode: json.data.orderCode || numericCode,
          accountNumber: json.data.accountNumber,
          accountName: json.data.accountName,
          bin: json.data.bin,
          amount: json.data.amount || roundedAmount,
        },
      };
    }

    return {
      session: null,
      error: json.desc || `PayOS trả lỗi (${json.code || res.status})`,
    };
  } catch (err) {
    return {
      session: null,
      error: err instanceof Error ? err.message : "Không thể kết nối máy chủ PayOS",
    };
  }
}

// ==============================================================================
// 4. MOMO API v2 (HMAC-SHA256 Wallet/QR + Redirect Return + IPN)
// ==============================================================================
export function isMomoConfigured(): boolean {
  return Boolean(
    process.env.MOMO_PARTNER_CODE?.trim() &&
      process.env.MOMO_ACCESS_KEY?.trim() &&
      process.env.MOMO_SECRET_KEY?.trim()
  );
}

export function buildMomoCallbackSignature(payload: Record<string, string | number | undefined>): string {
  const accessKey = (process.env.MOMO_ACCESS_KEY || "").trim();
  const secretKey = (process.env.MOMO_SECRET_KEY || "").trim();
  const raw =
    `accessKey=${accessKey}` +
    `&amount=${payload.amount ?? ""}` +
    `&extraData=${payload.extraData ?? ""}` +
    `&message=${payload.message ?? ""}` +
    `&orderId=${payload.orderId ?? ""}` +
    `&orderInfo=${payload.orderInfo ?? ""}` +
    `&orderType=${payload.orderType ?? ""}` +
    `&partnerCode=${payload.partnerCode ?? ""}` +
    `&payType=${payload.payType ?? ""}` +
    `&requestId=${payload.requestId ?? ""}` +
    `&responseTime=${payload.responseTime ?? ""}` +
    `&resultCode=${payload.resultCode ?? ""}` +
    `&transId=${payload.transId ?? ""}`;
  return crypto.createHmac("sha256", secretKey).update(raw, "utf-8").digest("hex");
}

export function verifyMomoCallbackSignature(payload: Record<string, string | number | undefined>): boolean {
  const secretKey = process.env.MOMO_SECRET_KEY?.trim() || "";
  const received = String(payload.signature || "");
  if (!secretKey || !received) return false;
  const expected = buildMomoCallbackSignature(payload);
  return timingSafeHexEqual(expected, received);
}

export function extractCpsOrderCodeFromMomo(payload: {
  extraData?: string;
  orderId?: string;
  orderInfo?: string;
}): string | null {
  if (payload.extraData) {
    try {
      const decoded = JSON.parse(Buffer.from(payload.extraData, "base64").toString("utf-8")) as {
        orderCode?: string;
      };
      if (decoded.orderCode && /CPS-\d{6}-\d{4,6}/i.test(decoded.orderCode)) {
        return decoded.orderCode.toUpperCase();
      }
    } catch {
      // ignore invalid base64
    }
  }
  const combined = `${payload.orderId || ""} ${payload.orderInfo || ""}`;
  const m = combined.match(/CPS-?(\d{6})-?(\d{4,6})/i);
  return m ? `CPS-${m[1]}-${m[2]}` : null;
}

export async function createMomoPaymentSession(input: {
  orderCode: string;
  amount: number;
  redirectUrl: string;
  ipnUrl: string;
}): Promise<{ session: MomoPaymentSession | null; error?: string }> {
  if (!isMomoConfigured()) return { session: null };

  const roundedAmount = Math.round(input.amount);
  // MoMo v2 giới hạn giao dịch cá nhân từ 1.000đ đến 50.000.000đ
  if (!Number.isFinite(roundedAmount) || roundedAmount < 1_000 || roundedAmount > 50_000_000) {
    return {
      session: null,
      error: "Ví MoMo hỗ trợ mỗi giao dịch từ 1.000đ đến 50.000.000đ (với đơn > 50TR vui lòng quét VietQR ngân hàng)",
    };
  }

  const partnerCode = process.env.MOMO_PARTNER_CODE!.trim();
  const accessKey = process.env.MOMO_ACCESS_KEY!.trim();
  const secretKey = process.env.MOMO_SECRET_KEY!.trim();
  const endpoint =
    process.env.MOMO_ENDPOINT?.trim() || "https://test-payment.momo.vn/v2/gateway/api/create";
  const requestType = process.env.MOMO_REQUEST_TYPE?.trim() || "captureWallet";

  const suffix = crypto.randomBytes(3).toString("hex");
  const requestId = `${input.orderCode}-${suffix}`;
  const momoOrderId = `${input.orderCode}-${suffix}`;
  const orderInfo = `Thanh toan don hang ${input.orderCode} tai CellphoneS`;
  const extraData = Buffer.from(JSON.stringify({ orderCode: input.orderCode }), "utf-8").toString(
    "base64"
  );

  const rawSignature =
    `accessKey=${accessKey}` +
    `&amount=${roundedAmount}` +
    `&extraData=${extraData}` +
    `&ipnUrl=${input.ipnUrl}` +
    `&orderId=${momoOrderId}` +
    `&orderInfo=${orderInfo}` +
    `&partnerCode=${partnerCode}` +
    `&redirectUrl=${input.redirectUrl}` +
    `&requestId=${requestId}` +
    `&requestType=${requestType}`;

  const signature = crypto
    .createHmac("sha256", secretKey)
    .update(rawSignature, "utf-8")
    .digest("hex");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnerCode,
        partnerName: "CellphoneS AI",
        storeId: "CellphoneSStore",
        requestId,
        amount: roundedAmount,
        orderId: momoOrderId,
        orderInfo,
        redirectUrl: input.redirectUrl,
        ipnUrl: input.ipnUrl,
        lang: "vi",
        requestType,
        autoCapture: true,
        extraData,
        signature,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = (await res.json().catch(() => ({}))) as {
      resultCode?: number;
      message?: string;
      payUrl?: string;
      qrCodeUrl?: string;
      deeplink?: string;
    };

    if (res.ok && json.resultCode === 0 && json.payUrl) {
      return {
        session: {
          payUrl: json.payUrl,
          qrCodeUrl: json.qrCodeUrl,
          deeplink: json.deeplink,
          requestId,
          momoOrderId,
          amount: roundedAmount,
        },
      };
    }

    return {
      session: null,
      error: json.message || `MoMo trả mã lỗi ${json.resultCode ?? res.status}`,
    };
  } catch (err) {
    return {
      session: null,
      error: err instanceof Error ? err.message : "Không thể kết nối cổng MoMo",
    };
  }
}

// ==============================================================================
// 5. LIVE GATEWAY STATUS INSPECTOR (dùng cho Admin Payment Hub & Checkout)
// ==============================================================================
export function getPaymentGatewaysStatus(): PaymentGatewayStatus[] {
  const vnpUrl = process.env.VNP_URL?.trim() || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
  const momoEp = process.env.MOMO_ENDPOINT?.trim() || "https://test-payment.momo.vn/v2/gateway/api/create";
  const vietqrOk = isVietQrCustomConfigured();
  const sepaySecretOk = isSepayWebhookConfigured();

  return [
    {
      id: "vietqr_sepay",
      name: "VietQR NAPAS 24/7 + SePay Auto-Webhook",
      configured: vietqrOk,
      mode: vietqrOk ? "live" : "demo",
      summary: vietqrOk
        ? `Đang nhận chuyển khoản về ${process.env.VIETQR_BANK_ID || "MB"} · ${process.env.VIETQR_ACCOUNT_NO?.slice(0, 3)}***${process.env.VIETQR_ACCOUNT_NO?.slice(-3)}${sepaySecretOk ? " (Webhook đã bảo vệ Secret)" : " (Chưa gắn Secret SePay)"}`
        : "Đang chạy mã QR mẫu — chỉ cần điền VIETQR_BANK_ID + VIETQR_ACCOUNT_NO vào .env là nhận tiền thật 24/7 (0đ phí).",
      requiredEnv: [
        { key: "VIETQR_BANK_ID", set: Boolean(process.env.VIETQR_BANK_ID?.trim()), hint: "MB, VCB, TCB, BIDV, ACB..." },
        { key: "VIETQR_ACCOUNT_NO", set: vietqrOk, hint: "Số tài khoản ngân hàng nhận tiền" },
        { key: "VIETQR_ACCOUNT_NAME", set: Boolean(process.env.VIETQR_ACCOUNT_NAME?.trim()), hint: "TEN CHU TAI KHOAN" },
        { key: "PAYMENT_WEBHOOK_SECRET", set: sepaySecretOk, hint: "API Key cấu hình trên SePay.vn (tùy chọn bảo mật)" },
      ],
      webhookPath: "/api/payment/webhook",
    },
    {
      id: "payos",
      name: "PayOS API v2 (VietQR Động + Link Thanh Toán)",
      configured: isPayosConfigured(),
      mode: isPayosConfigured() ? "live" : "demo",
      summary: isPayosConfigured()
        ? "Đã kết nối PayOS API v2 — tự động sinh link & QR động + xác thực chữ ký HMAC-SHA256 tức thì."
        : "Miễn phí cho cá nhân/đồ án tại my.payos.vn — dán đủ 3 khóa bên dưới vào .env là kích hoạt ngay!",
      requiredEnv: [
        { key: "PAYOS_CLIENT_ID", set: Boolean(process.env.PAYOS_CLIENT_ID?.trim()), hint: "Client ID từ my.payos.vn" },
        { key: "PAYOS_API_KEY", set: Boolean(process.env.PAYOS_API_KEY?.trim()), hint: "API Key từ my.payos.vn" },
        { key: "PAYOS_CHECKSUM_KEY", set: Boolean(process.env.PAYOS_CHECKSUM_KEY?.trim()), hint: "Checksum Key ký HMAC-SHA256" },
      ],
      webhookPath: "/api/payment/payos-webhook",
      returnPath: "/api/payment/payos-return",
    },
    {
      id: "vnpay",
      name: "VNPay v2.1.0 (Thẻ ATM / Visa / VNPAY-QR)",
      configured: isVnpayConfigured(),
      mode: !isVnpayConfigured() ? "demo" : vnpUrl.includes("sandbox") ? "sandbox" : "live",
      summary: isVnpayConfigured()
        ? `Đã kết nối VNPay (${vnpUrl.includes("sandbox") ? "Sandbox" : "Production"}) — hỗ trợ đủ Return URL & Server IPN HMAC-SHA512.`
        : "Đăng ký miễn phí tại sandbox.vnpayment.vn/devreg — điền 2 khóa TMN_CODE + HASH_SECRET là chạy cổng VNPay thật.",
      requiredEnv: [
        { key: "VNP_TMN_CODE", set: Boolean(process.env.VNP_TMN_CODE?.trim()), hint: "Mã Website / Terminal ID từ VNPay" },
        { key: "VNP_HASH_SECRET", set: Boolean(process.env.VNP_HASH_SECRET?.trim()), hint: "Chuỗi bí mật ký HMAC-SHA512" },
        { key: "VNP_URL", set: Boolean(process.env.VNP_URL?.trim()), hint: "Sandbox hoặc Production URL" },
      ],
      webhookPath: "/api/payment/vnpay-ipn",
      returnPath: "/api/payment/vnpay-return",
    },
    {
      id: "momo",
      name: "Ví Điện Tử MoMo API v2 (QR / App MoMo)",
      configured: isMomoConfigured(),
      mode: !isMomoConfigured() ? "demo" : momoEp.includes("test-payment") ? "sandbox" : "live",
      summary: isMomoConfigured()
        ? `Đã kết nối MoMo API v2 (${momoEp.includes("test-payment") ? "Sandbox" : "Production"}) — hỗ trợ mở App/QR MoMo & IPN HMAC-SHA256.`
        : "Điền 3 khóa từ developers.momo.vn / business.momo.vn vào .env để kích hoạt thanh toán Ví MoMo thật.",
      requiredEnv: [
        { key: "MOMO_PARTNER_CODE", set: Boolean(process.env.MOMO_PARTNER_CODE?.trim()), hint: "Partner Code MoMo" },
        { key: "MOMO_ACCESS_KEY", set: Boolean(process.env.MOMO_ACCESS_KEY?.trim()), hint: "Access Key MoMo" },
        { key: "MOMO_SECRET_KEY", set: Boolean(process.env.MOMO_SECRET_KEY?.trim()), hint: "Secret Key ký HMAC-SHA256" },
      ],
      webhookPath: "/api/payment/momo-ipn",
      returnPath: "/api/payment/momo-return",
    },
  ];
}
