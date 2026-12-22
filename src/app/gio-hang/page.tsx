"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { BranchRecord, OrderRecord, PaymentMethod, ProductRecord, VoucherRecord } from "@/types";
import { computeCartBundleSavings } from "@/lib/ai/algorithms";
import { calcSmemberDiscount, formatVnd, getSmemberTierLabel } from "@/lib/format";

import {
  CITIES,
  formatPaymentErrorMessage,
  KREDIVO_LOGO,
  MOMO_LOGO,
  ONEPAY_LOGO,
  VNPAY_LOGO,
  ZALOPAY_LOGO,
  type CheckoutStep,
  type GatewayConfigItem,
  type GatewaySession,
  type PaymentOptionItem,
} from "@/components/cart/types";
import { OrderSuccessView } from "@/components/cart/OrderSuccessView";
import { CartItemsStep } from "@/components/cart/CartItemsStep";
import { PaymentMethodModal } from "@/components/cart/PaymentMethodModal";
import { OnlineGatewayModal } from "@/components/cart/OnlineGatewayModal";

function CartContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    refreshAuth,
    cart,
    selectedCity: globalCity,
    setSelectedCity: setGlobalCity,
    updateCartQty,
    updateCartItemWarranty,
    removeFromCart,
    removeCartItems,
    syncCartWithCatalog,
    clearCart,
    appliedVoucherCode,
    setAppliedVoucherCode,
    tradeInSession,
    setTradeInSession,
    notify,
  } = useApp();

  // Exact CellphoneS 3-stage flow: Giỏ hàng -> 1. THÔNG TIN -> 2. THANH TOÁN
  const [step, setStep] = useState<CheckoutStep>("cart");
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const [itemsExpanded, setItemsExpanded] = useState(false);

  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [allProducts, setAllProducts] = useState<ProductRecord[]>([]);
  const [voucherInput, setVoucherInput] = useState(appliedVoucherCode);

  // Step 1: Thông tin khách hàng & nhận hàng
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [subscribePromo, setSubscribePromo] = useState(true);
  const [deliveryMethod, setDeliveryMethod] = useState<"DELIVERY_2H" | "PICKUP">("PICKUP");
  const [selectedCity, setSelectedCity] = useState<"Hà Nội" | "Hồ Chí Minh" | "Đà Nẵng">(globalCity || "Hà Nội");
  const [branchId, setBranchId] = useState("br-hn-1");
  const [shippingAddress, setShippingAddress] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [needCompanyInvoice, setNeedCompanyInvoice] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companyTaxId, setCompanyTaxId] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");

  // Step 2: Thanh toán
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("VNPAY_QR");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Real Online Payment Modal (VietQR + PayOS + VNPay + MoMo + Live Polling)
  const [pendingOrder, setPendingOrder] = useState<OrderRecord | null>(null);
  const [gateway, setGateway] = useState<GatewaySession | null>(null);
  const [savedUnpaid, setSavedUnpaid] = useState<{ order: OrderRecord; gateway: GatewaySession } | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [checkingOrderCode, setCheckingOrderCode] = useState<string | null>(null);
  const [gatewayConfigs, setGatewayConfigs] = useState<GatewayConfigItem[]>([]);

  // Keep newly added cart items checked by default
  useEffect(() => {
    setSelectedVariantIds((prev) => {
      const validIds = new Set(cart.map((c) => c.variantId));
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length === 0 && cart.length > 0) {
        return cart.map((c) => c.variantId);
      }
      const newOnes = cart.map((c) => c.variantId).filter((id) => !prev.includes(id));
      return prev.length === 0 ? cart.map((c) => c.variantId) : [...kept, ...newOnes];
    });
  }, [cart]);

  // Allow jumping straight to step via ?step=info
  useEffect(() => {
    const s = searchParams.get("step");
    if (s === "info" && cart.length > 0) setStep("info");
    else if (s === "payment" && cart.length > 0) setStep("payment");
  }, [searchParams, cart.length]);

  useEffect(() => {
    if (!paymentModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPaymentModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paymentModalOpen]);

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      notify(`Đã sao chép ${label}: ${value}`);
      setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      notify("Không thể sao chép tự động — vui lòng bôi đen để copy", "info");
    }
  };

  useEffect(() => {
    const paidCode = searchParams.get("paid");
    const checkingCode = searchParams.get("checking");
    const payErr = searchParams.get("paymentError");

    if (paidCode) {
      setCheckingOrderCode(null);
      fetch(`/api/orders?q=${encodeURIComponent(paidCode)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          const found = (d.orders || []).find((o: OrderRecord) => o.orderCode === paidCode);
          if (found && found.paymentStatus === "PAID") {
            setCreatedOrder(found);
            setSavedUnpaid(null);
            const paidVarIds = found.items
              .map((it: { variantId?: string }) => it.variantId)
              .filter(Boolean) as string[];
            if (paidVarIds.length > 0) removeCartItems(paidVarIds);
            else clearCart();
            void refreshAuth();
            notify(`Thanh toán trực tuyến thành công cho đơn ${paidCode}!`);
          } else if (found) {
            setCheckingOrderCode(paidCode);
            notify(`Đơn ${paidCode} đang chờ xác nhận thanh toán từ cổng ngân hàng.`, "info");
          }
        })
        .catch(() => {
          notify("Không thể kiểm tra lại trạng thái đơn hàng sau thanh toán", "error");
        });
    } else if (checkingCode) {
      setCheckingOrderCode(checkingCode);
      notify(`Đang đồng bộ xác nhận Webhook cho đơn ${checkingCode}...`, "info");
    } else if (payErr) {
      setCheckingOrderCode(null);
      notify(formatPaymentErrorMessage(payErr), "error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Poll /api/payment/status when returning from PayOS before webhook finishes
  useEffect(() => {
    if (!checkingOrderCode) return;
    let active = true;
    const deadline = Date.now() + 30_000;
    const checkNow = async () => {
      try {
        const res = await fetch(
          `/api/payment/status?code=${encodeURIComponent(checkingOrderCode)}`,
          { cache: "no-store" }
        );
        if (!res.ok || !active) return;
        const st = await res.json();
        if (st.paymentStatus === "PAID") {
          const ordRes = await fetch(`/api/orders?q=${encodeURIComponent(checkingOrderCode)}`, {
            cache: "no-store",
          });
          const ordData = await ordRes.json().catch(() => ({}));
          const found = (ordData.orders || []).find(
            (o: OrderRecord) => o.orderCode === checkingOrderCode
          );
          if (found && active) {
            setCreatedOrder(found);
            setSavedUnpaid(null);
            setCheckingOrderCode(null);
            const paidVarIds = found.items
              .map((it: { variantId?: string }) => it.variantId)
              .filter(Boolean) as string[];
            if (paidVarIds.length > 0) removeCartItems(paidVarIds);
            else clearCart();
            void refreshAuth();
            notify(`Đã xác nhận thanh toán thành công cho đơn ${checkingOrderCode}!`);
          }
        }
      } catch {
        // transient poll error
      }
    };
    void checkNow();
    const timer = setInterval(() => {
      if (Date.now() >= deadline) {
        clearInterval(timer);
        if (active) setCheckingOrderCode(null);
        return;
      }
      void checkNow();
    }, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [checkingOrderCode, clearCart, notify]);

  useEffect(() => {
    setVoucherInput(appliedVoucherCode);
  }, [appliedVoucherCode]);

  useEffect(() => {
    if (user) {
      setCustomerName(user.name.split("(")[0].trim());
      setCustomerPhone(user.phone || "");
      setCustomerEmail(user.email);
    }
  }, [user]);

  useEffect(() => {
    setSelectedCity(globalCity || "Hà Nội");
  }, [globalCity]);

  useEffect(() => {
    fetch("/api/vouchers", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setVouchers(d.vouchers || []))
      .catch(() => {});
    fetch("/api/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const brList: BranchRecord[] = d.branches || [];
        const prodList: ProductRecord[] = d.products || [];
        setBranches(brList);
        if (brList.length > 0 && !brList.some((b) => b.id === branchId)) {
          setBranchId(brList[0].id);
        }
        setAllProducts(prodList);
        syncCartWithCatalog(prodList);
      })
      .catch(() => {});
    fetch("/api/payment/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.gateways)) setGatewayConfigs(d.gateways);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 15-minute session countdown + live 3-second polling
  useEffect(() => {
    if (!pendingOrder || !gateway) return;
    const deadline = Date.now() + 15 * 60 * 1000;
    setSecondsLeft(900);

    const tickTimer = setInterval(() => {
      const rem = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(rem);
    }, 1000);

    const controller = new AbortController();
    const pollTimer = setInterval(async () => {
      if (Date.now() >= deadline) {
        clearInterval(pollTimer);
        return;
      }
      try {
        const res = await fetch(
          `/api/payment/status?code=${encodeURIComponent(pendingOrder.orderCode)}`,
          { cache: "no-store", signal: controller.signal }
        );
        if (res.ok) {
          const st = await res.json();
          if (st.paymentStatus === "PAID") {
            const paidVarIds = pendingOrder.items
              .map((it) => it.variantId)
              .filter(Boolean) as string[];
            setCreatedOrder({
              ...pendingOrder,
              paymentStatus: "PAID",
              orderStatus: "CONFIRMED",
              activatedImeis: st.activatedImeis || pendingOrder.activatedImeis,
            });
            setPendingOrder(null);
            setGateway(null);
            setSavedUnpaid(null);
            if (paidVarIds.length > 0) removeCartItems(paidVarIds);
            else clearCart();
            void refreshAuth();
            notify(`Đã nhận tiền chuyển khoản tự động! Đơn ${pendingOrder.orderCode} đã xác nhận.`);
          }
        }
      } catch {
        // ignore abort or transient poll error
      }
    }, 3000);

    return () => {
      controller.abort();
      clearInterval(pollTimer);
      clearInterval(tickTimer);
    };
  }, [pendingOrder, gateway, clearCart, notify]);

  const activeItems = useMemo(() => {
    const selected = cart.filter((c) => selectedVariantIds.includes(c.variantId));
    return selected.length > 0 ? selected : cart;
  }, [cart, selectedVariantIds]);

  const allSelected = cart.length > 0 && selectedVariantIds.length === cart.length;

  const activeQuantity = useMemo(
    () => activeItems.reduce((sum, i) => sum + i.quantity, 0),
    [activeItems]
  );

  const activeSubtotal = useMemo(
    () => activeItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [activeItems]
  );

  const warrantyTotal = useMemo(
    () => activeItems.reduce((sum, i) => sum + (i.warrantyPackage?.price || 0) * i.quantity, 0),
    [activeItems]
  );

  const cityBranches = useMemo(() => {
    const filtered = branches.filter((b) => b.city === selectedCity);
    return filtered.length > 0 ? filtered : branches;
  }, [branches, selectedCity]);

  useEffect(() => {
    if (cityBranches.length > 0 && !cityBranches.some((b) => b.id === branchId)) {
      setBranchId(cityBranches[0].id);
    }
  }, [cityBranches, branchId]);

  // 1. Giảm giá Combo Phụ kiện AI (khớp 100% Server)
  const bundleSavings = useMemo(
    () =>
      computeCartBundleSavings(
        activeItems.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        allProducts
      ),
    [activeItems, allProducts]
  );
  const bundleDiscount = Math.min(activeSubtotal, bundleSavings.totalBundleDiscount);
  const afterBundle = Math.max(0, activeSubtotal - bundleDiscount);

  // 2. Smember (bao gồm S-Student / S-Business khớp 100% Server) & Voucher
  const smemberDiscount = user
    ? calcSmemberDiscount(afterBundle, user.smemberTier, {
        isStudent: user.isStudent,
        isBusiness: user.isBusiness,
      })
    : 0;

  const activeVoucher = vouchers.find(
    (v) => v.code.toUpperCase() === appliedVoucherCode.trim().toUpperCase()
  );
  const voucherBelowMin = Boolean(activeVoucher && activeSubtotal < activeVoucher.minOrderAmount);
  const voucherDiscount =
    activeVoucher && activeSubtotal >= activeVoucher.minOrderAmount
      ? activeVoucher.discountType === "FIXED"
        ? Math.min(activeVoucher.discountValue, Math.max(0, afterBundle - smemberDiscount))
        : Math.min(
            Math.round((afterBundle * activeVoucher.discountValue) / 100),
            activeVoucher.maxDiscount || 999_999_999
          )
      : 0;

  // 3. Thu cũ đổi mới
  const hasEligibleTradeInTarget = useMemo(() => {
    const byId = new Map(allProducts.map((p) => [p.id, p]));
    return activeItems.some((c) => {
      const p = byId.get(c.productId);
      return (
        p &&
        ["phone", "laptop", "tablet", "watch"].includes(p.compatibilityProfile.deviceClass) &&
        c.unitPrice >= 3_000_000
      );
    });
  }, [activeItems, allProducts]);

  const appliedTradeInCredit =
    tradeInSession && hasEligibleTradeInTarget
      ? Math.min(
          Math.max(0, afterBundle - smemberDiscount - voucherDiscount),
          tradeInSession.totalCredit
        )
      : 0;

  const totalSavings = bundleDiscount + smemberDiscount + voucherDiscount + appliedTradeInCredit;
  const finalTotal = Math.max(0, activeSubtotal + warrantyTotal - totalSavings);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === branchId) || cityBranches[0],
    [branches, branchId, cityBranches]
  );

  const paymentOptions: {
    id: PaymentMethod;
    title: string;
    subtitle: string;
    promoBadge?: string;
    logo?: string;
    secondaryLogo?: string;
    icon?: "cod" | "installment";
  }[] = useMemo(() => {
    const vnpayLive = gatewayConfigs.find((g) => g.id === "vnpay")?.configured;
    const payosLive = gatewayConfigs.find((g) => g.id === "payos")?.configured;
    const momoLive = gatewayConfigs.find((g) => g.id === "momo")?.configured;
    return [
      {
        id: "VNPAY_QR",
        title: "Chuyển khoản ngân hàng qua mã QR / VNPAY",
        subtitle: vnpayLive
          ? "Đã nối VNPAY Live + Quét VietQR NAPAS 24/7"
          : payosLive
          ? "Đã nối PayOS QR Động + VietQR Ngân hàng 24/7"
          : "Quét VietQR NAPAS / VNPAY / PayOS · Xác nhận tự động 24/7",
        promoBadge: "Giảm thêm đến 350K qua VNPAY",
        logo: VNPAY_LOGO,
        secondaryLogo: ZALOPAY_LOGO,
      },
      {
        id: "MOMO_QR",
        title: "Thanh toán qua Ví MoMo",
        subtitle: momoLive
          ? "Đã kết nối MoMo API v2 Live + VietQR 24/7"
          : "Mở App MoMo hoặc quét QR ngân hàng siêu tốc",
        promoBadge: "Miễn phí giao dịch",
        logo: MOMO_LOGO,
      },
      {
        id: "COD",
        title:
          deliveryMethod === "PICKUP"
            ? "Thanh toán tại cửa hàng CellphoneS"
            : "Thanh toán khi nhận hàng (COD)",
        subtitle: "Kiểm tra máy nguyên seal trước khi thanh toán tiền mặt/quẹt thẻ",
        icon: "cod",
      },
      {
        id: "INSTALLMENT",
        title: "Trả góp 0% qua Thẻ tín dụng / Kredivo",
        subtitle: "Trả trước từ 0đ · Kỳ hạn linh hoạt 3 – 12 tháng · Duyệt online",
        promoBadge: "0% lãi suất",
        logo: ONEPAY_LOGO,
        secondaryLogo: KREDIVO_LOGO,
        icon: "installment",
      },
    ];
  }, [gatewayConfigs, deliveryMethod]);

  const currentPaymentOption =
    paymentOptions.find((o) => o.id === paymentMethod) || paymentOptions[0];

  const applyVoucher = (code: string) => {
    const found = vouchers.find((v) => v.code.toUpperCase() === code.trim().toUpperCase());
    if (!found) {
      notify("Mã giảm giá không tồn tại hoặc đã hết hạn", "error");
      return;
    }
    if (activeSubtotal < found.minOrderAmount) {
      notify(`Đơn hàng tối thiểu ${formatVnd(found.minOrderAmount)} để dùng mã ${found.code}`, "error");
      return;
    }
    setAppliedVoucherCode(found.code);
    setVoucherInput(found.code);
    notify(`Đã áp dụng mã ${found.code} thành công!`);
  };

  const toggleSelectAll = () => {
    if (allSelected) setSelectedVariantIds([]);
    else setSelectedVariantIds(cart.map((c) => c.variantId));
  };

  const toggleSelectItem = (variantId: string) => {
    setSelectedVariantIds((prev) =>
      prev.includes(variantId) ? prev.filter((id) => id !== variantId) : [...prev, variantId]
    );
  };

  const handleGoToInfo = () => {
    if (selectedVariantIds.length === 0) {
      notify("Vui lòng chọn ít nhất 1 sản phẩm để mua hàng", "error");
      return;
    }
    setStep("info");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleGoToPayment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (customerName.trim().length < 2) {
      notify("Vui lòng nhập Họ và tên người nhận", "error");
      return;
    }
    const digits = customerPhone.replace(/[^\d]/g, "");
    if (digits.length < 9 || digits.length > 11) {
      notify("Vui lòng nhập Số điện thoại hợp lệ (9–11 chữ số)", "error");
      return;
    }
    if (deliveryMethod === "DELIVERY_2H" && shippingAddress.trim().length < 5) {
      notify("Vui lòng nhập địa chỉ giao hàng chi tiết", "error");
      return;
    }
    if (needCompanyInvoice && (!companyName.trim() || !companyTaxId.trim())) {
      notify("Vui lòng điền Tên công ty và Mã số thuế để xuất hóa đơn VAT", "error");
      return;
    }
    setStep("payment");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFinalOrder = async () => {
    if (!agreeTerms) {
      notify("Vui lòng đồng ý với Điều khoản sử dụng của CellphoneS", "error");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setStep("info");
      notify("Vui lòng nhập Họ tên và Số điện thoại nhận hàng", "error");
      return;
    }

    setSubmitting(true);
    try {
      const isOnline = paymentMethod === "VNPAY_QR" || paymentMethod === "MOMO_QR";
      const finalAddress =
        deliveryMethod === "PICKUP"
          ? `Nhận tại ${selectedBranch?.name || "Chi nhánh CellphoneS"} — ${selectedBranch?.address || ""}`
          : `${shippingAddress.trim()} (${selectedCity})`;

      const purchasedVariantIds = activeItems.map((c) => c.variantId);
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          deliveryMethod,
          branchId: deliveryMethod === "PICKUP" ? selectedBranch?.id : undefined,
          shippingAddress: finalAddress,
          paymentMethod,
          voucherCode: appliedVoucherCode || undefined,
          tradeInEstimateId: appliedTradeInCredit > 0 ? tradeInSession?.estimateId : undefined,
          orderNote: orderNote.trim() || undefined,
          companyInvoice:
            needCompanyInvoice && companyName.trim() && companyTaxId.trim()
              ? {
                  companyName: companyName.trim(),
                  taxId: companyTaxId.trim(),
                  companyAddress: companyAddress.trim() || undefined,
                }
              : undefined,
          items: activeItems.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            productName: c.productName,
            variantLabel: c.variantLabel,
            unitPrice: c.unitPrice,
            quantity: c.quantity,
            warrantyPackageId: c.warrantyPackage?.id,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.order) {
        if (data.code === "INVALID_TRADE_IN") {
          setTradeInSession(null);
        }
        notify(data.error || "Không thể tạo đơn hàng", "error");
        return;
      }

      if (!isOnline || data.order.totalAmount === 0 || data.order.paymentStatus === "PAID") {
        setCreatedOrder(data.order);
        setSavedUnpaid(null);
        removeCartItems(purchasedVariantIds);
        if (appliedVoucherCode) setAppliedVoucherCode("");
        if (appliedTradeInCredit > 0) setTradeInSession(null);
        void refreshAuth();
        notify(`Đặt hàng thành công! Mã đơn: ${data.order.orderCode}`);
        return;
      }

      const payRes = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: data.order.orderCode,
          paymentMethod,
        }),
      });
      const payData = await payRes.json();
      if (payRes.ok && payData.alreadyPaid) {
        setCreatedOrder({ ...data.order, paymentStatus: "PAID", orderStatus: "CONFIRMED" });
        setSavedUnpaid(null);
        removeCartItems(purchasedVariantIds);
        if (appliedVoucherCode) setAppliedVoucherCode("");
        if (appliedTradeInCredit > 0) setTradeInSession(null);
        void refreshAuth();
        notify(`Đơn hàng ${data.order.orderCode} đã được xác nhận thanh toán!`);
      } else if (payRes.ok && payData.vietQr) {
        setPendingOrder(data.order);
        setGateway(payData);
        setSavedUnpaid({ order: data.order, gateway: payData });
      } else {
        notify(
          payData.error ||
            `Đơn ${data.order.orderCode} đã tạo nhưng cổng thanh toán tạm gián đoạn — vui lòng thanh toán lại hoặc theo dõi tại Tra cứu đơn hàng.`,
          "error"
        );
      }
    } catch {
      notify("Lỗi kết nối khi tạo đơn hàng — vui lòng thử lại", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const simulateWebhookPaid = async () => {
    if (!pendingOrder) return;
    setConfirming(true);
    try {
      const res = await fetch("/api/payment/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: pendingOrder.orderCode,
          transferAmount: pendingOrder.totalAmount,
          demoConfirm: true,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        const paidOrder: OrderRecord =
          d.order || { ...pendingOrder, paymentStatus: "PAID", orderStatus: "CONFIRMED" };
        const paidVarIds = paidOrder.items
          .map((it) => it.variantId)
          .filter(Boolean) as string[];
        setCreatedOrder(paidOrder);
        setPendingOrder(null);
        setGateway(null);
        setSavedUnpaid(null);
        if (paidVarIds.length > 0) removeCartItems(paidVarIds);
        else clearCart();
        if (appliedVoucherCode) setAppliedVoucherCode("");
        if (tradeInSession) setTradeInSession(null);
        void refreshAuth();
        notify(`Xác nhận thanh toán thành công cho đơn ${pendingOrder.orderCode}!`);
      } else {
        notify(d.error || "Không thể xác nhận thanh toán tự động", "error");
      }
    } catch {
      notify("Lỗi kết nối webhook xác nhận thanh toán", "error");
    } finally {
      setConfirming(false);
    }
  };

  /* ==================== ORDER SUCCESS SCREEN ==================== */
  if (createdOrder) {
    return (
      <OrderSuccessView
        createdOrder={createdOrder}
        onTrackOrder={(code) => router.push(`/tra-cuu-don-hang?q=${encodeURIComponent(code)}`)}
      />
    );
  }

  return (
    <div className="min-h-[calc(100vh-126px)] bg-[#f4f6f8] pb-36">
      <div className="max-w-[640px] mx-auto px-3 sm:px-0 pt-2">
        {/* ==================== CELLPHONES TOP HEADER BAR ==================== */}
        <div className="relative flex items-center justify-center py-3.5 border-b border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => {
              if (step === "payment") setStep("info");
              else if (step === "info") setStep("cart");
              else router.push("/");
            }}
            aria-label="Quay lại"
            className="absolute left-0 p-1.5 rounded-full hover:bg-zinc-200/70 text-zinc-800 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[17px] sm:text-[18px] font-bold text-zinc-900">
            {step === "cart"
              ? "Giỏ hàng của bạn"
              : step === "info"
              ? "Thông tin"
              : "Thanh toán"}
          </h1>
        </div>

        {/* ==================== 2-STEP PROGRESS TABS (EXACT CELLPHONES) ==================== */}
        {cart.length > 0 && step !== "cart" && (
          <div className="grid grid-cols-2 gap-3 pt-2.5 mb-4">
            <button
              type="button"
              onClick={() => setStep("info")}
              className={`pb-2.5 text-[14px] font-bold uppercase tracking-wide border-b-[3px] transition cursor-pointer ${
                step === "info"
                  ? "text-[#d70018] border-[#d70018]"
                  : "text-zinc-500 border-zinc-300 hover:text-zinc-800"
              }`}
            >
              1. Thông tin
            </button>
            <button
              type="button"
              onClick={() => handleGoToPayment()}
              className={`pb-2.5 text-[14px] font-bold uppercase tracking-wide border-b-[3px] transition cursor-pointer ${
                step === "payment"
                  ? "text-[#d70018] border-[#d70018]"
                  : "text-zinc-400 border-zinc-300 hover:text-zinc-700"
              }`}
            >
              2. Thanh toán
            </button>
          </div>
        )}

        {/* PayOS / Webhook Sync Checking Banner */}
        {checkingOrderCode && !createdOrder && (
          <div className="mt-3 rounded-[10px] bg-[#ebf3fe] border border-[#93c5fd] p-3 flex items-center justify-between gap-2 text-xs text-[#1e478a]">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
              <span>
                Đang đồng bộ xác nhận tự động cho đơn <strong>{checkingOrderCode}</strong>...
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCheckingOrderCode(null)}
              className="px-2 py-0.5 rounded border border-[#93c5fd] font-semibold cursor-pointer shrink-0"
            >
              Ẩn
            </button>
          </div>
        )}

        {/* Reopen Unpaid Online Order Banner */}
        {savedUnpaid && !pendingOrder && (
          <div className="mt-3 rounded-[10px] bg-[#ebf3fe] border border-[#93c5fd] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#1e478a]">
              <QrCode className="w-4 h-4 shrink-0" />
              <span>
                Đơn <strong>{savedUnpaid.order.orderCode}</strong> ({formatVnd(savedUnpaid.order.totalAmount)}) đang chờ quét QR.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPendingOrder(savedUnpaid.order);
                  setGateway(savedUnpaid.gateway);
                }}
                className="px-3 py-1 rounded-[6px] bg-[#2570eb] text-white font-bold cursor-pointer"
              >
                Mở lại mã QR
              </button>
              <button
                type="button"
                onClick={() => setSavedUnpaid(null)}
                className="px-2 py-1 rounded-[6px] border border-[#93c5fd] text-[#1e478a] font-semibold cursor-pointer"
              >
                Bỏ qua
              </button>
            </div>
          </div>
        )}

        {/* ==================== EMPTY CART STATE ==================== */}
        {cart.length === 0 ? (
          <div className="mt-8 bg-white rounded-[14px] border border-[#e5e7eb] p-10 text-center space-y-4">
            <img
              src="/images/smember-register-mascot.png"
              alt="Giỏ hàng trống"
              className="w-24 h-24 object-contain mx-auto opacity-90"
            />
            <div className="space-y-1">
              <p className="text-[15px] font-bold text-zinc-900">
                Giỏ hàng của bạn đang trống.
              </p>
              <p className="text-[13px] text-zinc-500">
                Hãy chọn thêm sản phẩm để mua sắm nhé!
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center justify-center h-[42px] px-7 rounded-[8px] bg-[#d70018] hover:bg-[#b80014] text-white text-[14px] font-bold transition"
            >
              Quay lại trang chủ
            </Link>
          </div>
        ) : step === "cart" ? (
          /* ==================== STEP 0: GIỎ HÀNG CỦA BẠN ==================== */
          <CartItemsStep
            cart={cart}
            selectedVariantIds={selectedVariantIds}
            allSelected={allSelected}
            toggleSelectAll={toggleSelectAll}
            toggleSelectItem={toggleSelectItem}
            removeFromCart={removeFromCart}
            updateCartQty={updateCartQty}
            updateCartItemWarranty={updateCartItemWarranty}
            bundleDiscount={bundleDiscount}
            bundleSavings={bundleSavings}
            tradeInSession={tradeInSession}
            appliedTradeInCredit={appliedTradeInCredit}
            setTradeInSession={setTradeInSession}
            notify={notify}
          />
        ) : step === "info" ? (
          /* ==================== STEP 1: 1. THÔNG TIN ==================== */
          <form id="cps-checkout-info-form" onSubmit={handleGoToPayment} className="space-y-5">
            {/* Compact Order Product Summary Card */}
            <div className="bg-white rounded-[12px] border border-[#e5e7eb] p-4 space-y-3">
              {(itemsExpanded ? activeItems : activeItems.slice(0, 1)).map((item) => (
                <div key={item.variantId} className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    referrerPolicy="no-referrer"
                    className="w-[62px] h-[62px] object-contain rounded-[8px] border border-zinc-100 p-0.5 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-semibold text-zinc-900 line-clamp-2">
                      {item.productName} - {item.variantLabel}
                    </p>
                    <div className="flex items-center justify-between mt-1.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[14.5px] font-bold text-[#d70018]">
                          {formatVnd(item.unitPrice)}
                        </span>
                        {item.originalPrice > item.unitPrice && (
                          <span className="text-[12px] text-zinc-400 line-through">
                            {formatVnd(item.originalPrice)}
                          </span>
                        )}
                      </div>
                      <span className="text-[12.5px] text-zinc-600">
                        Số lượng: <strong className="text-[#d70018]">{item.quantity}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              {activeItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setItemsExpanded((v) => !v)}
                  className="w-full pt-2 border-t border-zinc-100 text-[12.5px] text-zinc-600 hover:text-[#d70018] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>
                    {itemsExpanded
                      ? "Thu gọn danh sách"
                      : `và ${activeItems.length - 1} sản phẩm khác`}
                  </span>
                  {itemsExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>

            {/* THÔNG TIN KHÁCH HÀNG */}
            <section>
              <h2 className="text-[13.5px] font-semibold text-zinc-700 uppercase tracking-wide mb-2">
                Thông tin khách hàng
              </h2>
              <div className="bg-white rounded-[12px] border border-[#e5e7eb] p-4 space-y-4">
                {user ? (
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[15px] font-bold text-zinc-900">
                        {customerName || user.name.split("(")[0].trim()}
                      </span>
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#fbe6e8] border border-[#f3b0b7] text-[#d70018] text-[10.5px] font-extrabold uppercase">
                        {getSmemberTierLabel(user.smemberTier)}
                      </span>
                    </div>
                    <span className="text-[13px] text-zinc-500">{customerPhone || user.phone}</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-[8px] bg-[#f8f9fa] px-3 py-2 text-[12.5px]">
                    <span className="text-zinc-600">
                      Đăng nhập Smember để nhận chiết khấu &amp; tích điểm
                    </span>
                    <Link
                      href="/dang-nhap?next=/gio-hang?step=info"
                      className="text-[#d70018] font-bold hover:underline shrink-0"
                    >
                      Đăng nhập
                    </Link>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                      Họ và tên <span className="text-[#d70018]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nhập họ và tên người nhận"
                      className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                      Số điện thoại <span className="text-[#d70018]">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Nhập số điện thoại"
                      className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Nhập email nhận hóa đơn VAT"
                    className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-transparent"
                  />
                  <p className="text-[11.5px] text-zinc-500 italic mt-1">
                    (*) Hóa đơn VAT sẽ được gửi qua email này
                  </p>
                </div>

                <label className="flex items-center gap-2 text-[13px] text-zinc-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={subscribePromo}
                    onChange={(e) => setSubscribePromo(e.target.checked)}
                    className="w-4 h-4 accent-[#d70018] rounded cursor-pointer"
                  />
                  <span>Nhận email thông báo và ưu đãi từ CellphoneS</span>
                </label>
              </div>
            </section>

            {/* THÔNG TIN NHẬN HÀNG */}
            <section>
              <h2 className="text-[13.5px] font-semibold text-zinc-700 uppercase tracking-wide mb-2">
                Thông tin nhận hàng
              </h2>
              <div className="bg-white rounded-[12px] border border-[#e5e7eb] overflow-hidden">
                {/* 2-Tab Delivery Mode Header (Exact CellphoneS Style) */}
                <div className="grid grid-cols-2 bg-[#f1f3f5]">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("PICKUP")}
                    className={`py-3 px-3 text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                      deliveryMethod === "PICKUP"
                        ? "bg-white text-zinc-900 rounded-tr-[10px]"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        deliveryMethod === "PICKUP" ? "border-[#d70018]" : "border-zinc-400"
                      }`}
                    >
                      {deliveryMethod === "PICKUP" && (
                        <span className="w-2 h-2 rounded-full bg-[#d70018]" />
                      )}
                    </span>
                    <Store className="w-4 h-4 text-[#d70018]" />
                    <span>Nhận tại cửa hàng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("DELIVERY_2H")}
                    className={`py-3 px-3 text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
                      deliveryMethod === "DELIVERY_2H"
                        ? "bg-white text-zinc-900 rounded-tl-[10px]"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        deliveryMethod === "DELIVERY_2H" ? "border-[#d70018]" : "border-zinc-400"
                      }`}
                    >
                      {deliveryMethod === "DELIVERY_2H" && (
                        <span className="w-2 h-2 rounded-full bg-[#d70018]" />
                      )}
                    </span>
                    <Truck className="w-4 h-4 text-[#2570eb]" />
                    <span>Giao hàng tận nơi</span>
                  </button>
                </div>

                {/* Delivery Form Body */}
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                        Tỉnh / Thành phố
                      </label>
                      <select
                        value={selectedCity}
                        onChange={(e) => {
                          const next = e.target.value as "Hà Nội" | "Hồ Chí Minh" | "Đà Nẵng";
                          setSelectedCity(next);
                          setGlobalCity(next);
                        }}
                        className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-white font-medium"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c === "Hồ Chí Minh" ? "TP. Hồ Chí Minh" : c}
                          </option>
                        ))}
                      </select>
                    </div>

                    {deliveryMethod === "PICKUP" ? (
                      <div>
                        <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                          Chọn địa chỉ cửa hàng
                        </label>
                        <select
                          value={branchId}
                          onChange={(e) => setBranchId(e.target.value)}
                          className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-white font-medium"
                        >
                          {cityBranches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} — {b.address}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                          Số nhà, tên đường <span className="text-[#d70018]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="VD: 117 Thái Hà, Đống Đa"
                          className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-transparent"
                        />
                      </div>
                    )}
                  </div>

                  {deliveryMethod === "PICKUP" && selectedBranch && (
                    <div className="rounded-[8px] bg-[#f8f9fa] border border-zinc-200 px-3 py-2 text-[12.5px] text-zinc-700 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#d70018] shrink-0" />
                      <span>
                        <strong>{selectedBranch.name}</strong>: {selectedBranch.address} (Giữ hàng trong 24h)
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11.5px] text-zinc-500 uppercase font-semibold mb-1">
                      Ghi chú khác (nếu có)
                    </label>
                    <input
                      type="text"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="VD: Giao giờ hành chính, hỗ trợ chuyển dữ liệu..."
                      className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[14px] text-zinc-900 bg-transparent"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* XUẤT HÓA ĐƠN CÔNG TY (EXACT CELLPHONES) */}
            <section className="bg-white rounded-[12px] border border-[#e5e7eb] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13.5px]">
                <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-zinc-500" />
                  <span>Quý khách có muốn xuất hóa đơn công ty không?</span>
                </span>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="company-vat"
                      checked={needCompanyInvoice}
                      onChange={() => setNeedCompanyInvoice(true)}
                      className="accent-[#d70018] cursor-pointer"
                    />
                    <span>Có</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="company-vat"
                      checked={!needCompanyInvoice}
                      onChange={() => setNeedCompanyInvoice(false)}
                      className="accent-[#d70018] cursor-pointer"
                    />
                    <span>Không</span>
                  </label>
                </div>
              </div>

              {needCompanyInvoice && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Tên công ty *"
                    className="h-9 px-3 rounded-[8px] border border-zinc-300 text-[13px]"
                  />
                  <input
                    type="text"
                    value={companyTaxId}
                    onChange={(e) => setCompanyTaxId(e.target.value)}
                    placeholder="Mã số thuế *"
                    className="h-9 px-3 rounded-[8px] border border-zinc-300 text-[13px]"
                  />
                  <input
                    type="text"
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                    placeholder="Địa chỉ đăng ký công ty"
                    className="sm:col-span-2 h-9 px-3 rounded-[8px] border border-zinc-300 text-[13px]"
                  />
                </div>
              )}
            </section>
          </form>
        ) : (
          /* ==================== STEP 2: 2. THANH TOÁN (EXACT CELLPHONES) ==================== */
          <div className="space-y-5">
            {/* Card 1: Mã giảm giá + Tổng quan chi phí */}
            <div className="bg-white rounded-[12px] border border-[#e5e7eb] p-4 space-y-4">
              {/* Voucher Row */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã giảm giá (chỉ áp dụng 1 lần)"
                      className="w-full h-10 border-b border-zinc-300 focus:border-[#d70018] focus:outline-none text-[13.5px] font-medium uppercase bg-transparent"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => applyVoucher(voucherInput)}
                    className={`h-9 px-4 rounded-[8px] text-[13px] font-semibold cursor-pointer transition shrink-0 ${
                      voucherInput.trim()
                        ? "bg-[#d70018] hover:bg-[#b80014] text-white"
                        : "bg-[#f3f4f6] text-zinc-500 hover:bg-zinc-200"
                    }`}
                  >
                    Áp dụng
                  </button>
                  {appliedVoucherCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedVoucherCode("");
                        setVoucherInput("");
                        notify("Đã gỡ mã giảm giá", "info");
                      }}
                      className="h-9 px-3 rounded-[8px] border border-zinc-300 hover:border-[#d70018] text-zinc-700 hover:text-[#d70018] text-[12.5px] font-semibold cursor-pointer shrink-0"
                    >
                      Bỏ mã
                    </button>
                  )}
                </div>

                {voucherBelowMin && activeVoucher && (
                  <p className="text-[11.5px] text-amber-700 font-medium">
                    ⚠ Mã {activeVoucher.code} yêu cầu đơn từ {formatVnd(activeVoucher.minOrderAmount)}.
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {vouchers.map((v) => {
                    const eligible = activeSubtotal >= v.minOrderAmount;
                    const valLabel =
                      v.discountType === "FIXED"
                        ? `-${formatVnd(v.discountValue)}`
                        : `-${v.discountValue}%`;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => applyVoucher(v.code)}
                        title={`${v.title} (Đơn từ ${formatVnd(v.minOrderAmount)})`}
                        className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                          appliedVoucherCode === v.code
                            ? "border-[#d70018] bg-[#fbe6e8] text-[#d70018]"
                            : eligible
                            ? "border-zinc-200 bg-[#f8f9fa] text-zinc-700 hover:border-[#d70018]"
                            : "border-zinc-200 bg-zinc-50 text-zinc-400"
                        }`}
                      >
                        <Tag className="w-3 h-3" />
                        <span>{v.code}</span>
                        <span className="opacity-75">({valLabel})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Exact CellphoneS Cost Breakdown Rows */}
              <div className="pt-3 border-t border-zinc-100 space-y-2.5 text-[13.5px]">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Số lượng sản phẩm</span>
                  <span className="font-semibold text-zinc-900">
                    {String(activeQuantity).padStart(2, "0")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Tiền hàng (tạm tính)</span>
                  <span className="font-semibold text-zinc-900">{formatVnd(activeSubtotal)}</span>
                </div>
                {warrantyTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Gói bảo hành mở rộng</span>
                    <span className="font-semibold text-zinc-900">+{formatVnd(warrantyTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-zinc-500">Phí vận chuyển</span>
                  <span className="font-semibold text-emerald-600">Miễn phí</span>
                </div>
                {bundleDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Ưu đãi Combo Phụ kiện AI</span>
                    <span className="font-bold">- {formatVnd(bundleDiscount)}</span>
                  </div>
                )}
                {smemberDiscount > 0 && (
                  <div className="flex justify-between text-[#2570eb]">
                    <span>Chiết khấu Smember ({getSmemberTierLabel(user!.smemberTier)})</span>
                    <span className="font-bold">- {formatVnd(smemberDiscount)}</span>
                  </div>
                )}
                {voucherDiscount > 0 && (
                  <div className="flex justify-between text-[#d70018]">
                    <span>Giảm giá trực tiếp ({appliedVoucherCode})</span>
                    <span className="font-bold">- {formatVnd(voucherDiscount)}</span>
                  </div>
                )}
                {tradeInSession && (
                  <div className="flex justify-between items-center text-[#d70018]">
                    <span className="flex items-center gap-1.5">
                      <span>Trợ giá Thu cũ ({tradeInSession.deviceName})</span>
                      <button
                        type="button"
                        onClick={() => setTradeInSession(null)}
                        className="text-[11px] underline text-zinc-500 hover:text-[#d70018] cursor-pointer"
                      >
                        Bỏ
                      </button>
                    </span>
                    <span className="font-bold">
                      {appliedTradeInCredit > 0 ? `- ${formatVnd(appliedTradeInCredit)}` : "0đ"}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-zinc-200 flex items-baseline justify-between">
                  <div>
                    <span className="font-bold text-[14.5px] text-zinc-900">Tổng tiền</span>
                    <p className="text-[11.5px] text-zinc-400">
                      Đã gồm VAT và được làm tròn
                    </p>
                  </div>
                  <span className="text-[18px] font-extrabold text-[#d70018]">
                    {formatVnd(finalTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Section: THÔNG TIN THANH TOÁN (Exact CellphoneS Card + Modal Picker) */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[13.5px] font-semibold text-zinc-700 uppercase tracking-wide">
                  Thông tin thanh toán
                </h2>
                {gatewayConfigs.length > 0 && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {gatewayConfigs.some((g) => g.configured)
                      ? `${gatewayConfigs.filter((g) => g.configured).length}/4 cổng Live`
                      : "VietQR 24/7 sẵn sàng"}
                  </span>
                )}
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => setPaymentModalOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setPaymentModalOpen(true);
                }}
                className="bg-white rounded-[12px] border border-[#e5e7eb] hover:border-[#d70018] p-4 flex items-center justify-between gap-3 cursor-pointer transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-[46px] h-[46px] rounded-[10px] border border-zinc-200 bg-white flex items-center justify-center p-1.5 shrink-0">
                    {currentPaymentOption.logo ? (
                      <img
                        src={currentPaymentOption.logo}
                        alt={currentPaymentOption.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : currentPaymentOption.icon === "cod" ? (
                      <Banknote className="w-6 h-6 text-[#d70018]" />
                    ) : (
                      <CreditCard className="w-6 h-6 text-[#2570eb]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-zinc-900 leading-snug">
                      {currentPaymentOption.title}
                    </p>
                    <p className="text-[12px] text-zinc-500 mt-0.5 truncate">
                      {currentPaymentOption.subtitle}
                    </p>
                    {currentPaymentOption.promoBadge && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#fbe6e8] text-[#d70018] text-[10.5px] font-bold">
                        {currentPaymentOption.promoBadge}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-[13px] font-semibold text-[#d70018] inline-flex items-center gap-0.5 shrink-0">
                  <span>Thay đổi</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </section>

            {/* Section: THÔNG TIN NHẬN HÀNG (Read-only Review Card — Exact CellphoneS) */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[13.5px] font-semibold text-zinc-700 uppercase tracking-wide">
                  Thông tin nhận hàng
                </h2>
                <button
                  type="button"
                  onClick={() => setStep("info")}
                  className="text-[12.5px] font-semibold text-[#2570eb] hover:underline cursor-pointer"
                >
                  Chỉnh sửa
                </button>
              </div>
              <div className="bg-white rounded-[12px] border border-[#e5e7eb] p-4 space-y-2.5 text-[13.5px]">
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">Khách hàng</span>
                  <span className="font-semibold text-zinc-900 text-right">{customerName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">Số điện thoại</span>
                  <span className="font-semibold text-zinc-900 text-right">{customerPhone}</span>
                </div>
                {customerEmail && (
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500 shrink-0">Email</span>
                    <span className="font-semibold text-zinc-900 text-right">{customerEmail}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">
                    {deliveryMethod === "PICKUP" ? "Nhận hàng tại" : "Giao hàng đến"}
                  </span>
                  <span className="font-semibold text-zinc-900 text-right max-w-[68%]">
                    {deliveryMethod === "PICKUP"
                      ? `${selectedBranch?.name || "CellphoneS"} — ${selectedBranch?.address || ""}`
                      : `${shippingAddress} (${selectedCity})`}
                  </span>
                </div>
                {orderNote && (
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500 shrink-0">Ghi chú</span>
                    <span className="text-zinc-800 text-right max-w-[68%]">{orderNote}</span>
                  </div>
                )}
                {needCompanyInvoice && (
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500 shrink-0">Hóa đơn công ty</span>
                    <span className="font-semibold text-zinc-900 text-right max-w-[68%]">
                      {companyName} (MST: {companyTaxId})
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Agreement Checkbox */}
            <label className="flex items-start gap-2.5 px-1 text-[13px] text-zinc-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#d70018] rounded cursor-pointer shrink-0"
              />
              <span>
                Bằng việc Đặt hàng, bạn đồng ý với{" "}
                <span className="text-[#2570eb] font-medium">Điều khoản sử dụng</span> của CellphoneS.
              </span>
            </label>
          </div>
        )}
      </div>

      {/* ==================== STICKY WHITE BOTTOM CHECKOUT BAR (EXACT CELLPHONES) ==================== */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-[1050] bg-white border-t border-[#e5e7eb] shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
          <div className="max-w-[640px] mx-auto px-4 py-3">
            {step === "cart" ? (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12.5px] text-zinc-500">Tạm tính:</div>
                  <div className="text-[18px] sm:text-[20px] font-extrabold text-[#d70018] leading-tight">
                    {formatVnd(finalTotal)}
                  </div>
                  {totalSavings > 0 && (
                    <div className="text-[11px] text-emerald-600 font-semibold">
                      Tiết kiệm {formatVnd(totalSavings)}
                    </div>
                  )}
                </div>
                <button
                  key="cta-cart"
                  type="button"
                  disabled={selectedVariantIds.length === 0}
                  onClick={handleGoToInfo}
                  className="h-[44px] px-7 sm:px-10 rounded-[8px] bg-[#d70018] hover:bg-[#b80014] disabled:bg-zinc-300 text-white text-[14.5px] font-bold cursor-pointer disabled:cursor-not-allowed transition shrink-0"
                >
                  Mua ngay ({activeQuantity})
                </button>
              </div>
            ) : step === "info" ? (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[14px] font-semibold text-zinc-700">Tổng tiền tạm tính:</span>
                  <span className="text-[18px] font-extrabold text-[#d70018]">
                    {formatVnd(finalTotal)}
                  </span>
                </div>
                <button
                  key="cta-info"
                  type="button"
                  onClick={() => handleGoToPayment()}
                  className="w-full h-[44px] rounded-[8px] bg-[#d70018] hover:bg-[#b80014] text-white text-[15px] font-bold cursor-pointer transition"
                >
                  Tiếp tục
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[14px] font-semibold text-zinc-700">Tổng tiền tạm tính:</span>
                  <span className="text-[18px] font-extrabold text-[#d70018]">
                    {formatVnd(finalTotal)}
                  </span>
                </div>
                <button
                  key="cta-payment"
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleFinalOrder()}
                  className="w-full h-[44px] rounded-[8px] bg-[#d70018] hover:bg-[#b80014] disabled:opacity-60 text-white text-[15px] font-bold flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {submitting
                      ? "Đang khởi tạo thanh toán..."
                      : paymentMethod === "COD"
                      ? "Đặt hàng"
                      : "Thanh toán"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== CELLPHONES PAYMENT METHOD PICKER MODAL ==================== */}
      <PaymentMethodModal
        open={paymentModalOpen}
        paymentOptions={paymentOptions as PaymentOptionItem[]}
        paymentMethod={paymentMethod}
        onSelectMethod={setPaymentMethod}
        onClose={() => setPaymentModalOpen(false)}
      />

      {/* ==================== REAL VIETQR + PAYOS + VNPAY + MOMO LIVE MODAL ==================== */}
      <OnlineGatewayModal
        pendingOrder={pendingOrder}
        gateway={gateway}
        secondsLeft={secondsLeft}
        copiedField={copiedField}
        confirming={confirming}
        onCopyText={copyText}
        onClose={() => {
          setPendingOrder(null);
          setGateway(null);
        }}
        onSimulatePaid={simulateWebhookPaid}
      />
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f6f8] flex items-center justify-center text-sm text-zinc-500">
          Đang tải giỏ hàng CellphoneS...
        </div>
      }
    >
      <CartContent />
    </Suspense>
  );
}
