"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, ProductRecord, PublicUser, WarrantyPackageSelection } from "@/types";
import { getEffectiveVariantPrice } from "@/lib/format";
import { findCarePackageForProduct } from "@/lib/care-packages";

export interface TradeInSession {
  estimateId: string;
  deviceName: string;
  storage: string;
  aiGrade: string;
  estimatedValue: number;
  bonusSubsidy: number;
  totalCredit: number;
}

type CityName = "Hà Nội" | "Hồ Chí Minh" | "Đà Nẵng";
const VALID_CITIES = new Set<CityName>(["Hà Nội", "Hồ Chí Minh", "Đà Nẵng"]);

interface ToastMessage {
  id: number;
  text: string;
  tone?: "success" | "info" | "error";
}

interface AppContextValue {
  user: PublicUser | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  switchDemoUser: (preset: "svip" | "smem" | "admin") => Promise<boolean>;
  logout: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (item: CartItem) => void;
  addProductQuickToCart: (product: ProductRecord, variantIdx?: number) => void;
  updateCartQty: (variantId: string, delta: number) => void;
  updateCartItemWarranty: (variantId: string, warranty?: WarrantyPackageSelection) => void;
  removeFromCart: (variantId: string) => void;
  removeCartItems: (variantIds: string[]) => void;
  syncCartWithCatalog: (products: ProductRecord[]) => void;
  clearCart: () => void;

  appliedVoucherCode: string;
  setAppliedVoucherCode: (code: string) => void;
  tradeInSession: TradeInSession | null;
  setTradeInSession: (session: TradeInSession | null) => void;
  tradeInCredit: number;
  setTradeInCredit: (amount: number) => void;

  compareSlugs: string[];
  toggleCompare: (slug: string, name?: string) => void;
  clearCompare: () => void;

  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;

  selectedCity: CityName;
  setSelectedCity: (city: CityName) => void;

  aiDockOpen: boolean;
  setAiDockOpen: (open: boolean) => void;
  pendingAiPrompt: string;
  openAiWithPrompt: (prompt: string) => void;
  clearPendingAiPrompt: () => void;

  visualSearchOpen: boolean;
  setVisualSearchOpen: (open: boolean) => void;

  notify: (text: string, tone?: "success" | "info" | "error") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readStorageJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
    return null;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedVoucherCode, setAppliedVoucherCodeState] = useState("");
  const [tradeInSession, setTradeInSessionState] = useState<TradeInSession | null>(null);
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<CityName>("Hà Nội");
  const [aiDockOpen, setAiDockOpen] = useState(false);
  const [pendingAiPrompt, setPendingAiPrompt] = useState("");
  const [visualSearchOpen, setVisualSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const toastSeqRef = useRef(0);
  const toastTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const t of toastTimersRef.current) clearTimeout(t);
    };
  }, []);

  const notify = useCallback((text: string, tone: "success" | "info" | "error" = "success") => {
    toastSeqRef.current += 1;
    const id = toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
    toastTimersRef.current.push(timer);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      // ignore
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();

    const savedCart = readStorageJson<unknown>("cps_cart");
    if (Array.isArray(savedCart)) {
      const dedup = new Map<string, CartItem>();
      for (const raw of savedCart) {
        if (!raw || typeof raw !== "object") continue;
        const it = raw as Partial<CartItem>;
        const qty = Number(it.quantity);
        const price = Number(it.unitPrice);
        if (
          typeof it.productId === "string" &&
          it.productId &&
          typeof it.variantId === "string" &&
          it.variantId &&
          typeof it.productName === "string" &&
          Number.isFinite(price) &&
          price >= 0 &&
          Number.isInteger(qty) &&
          qty >= 1
        ) {
          const prev = dedup.get(it.variantId);
          const rawWarranty = it.warrantyPackage;
          const cleanWarranty =
            rawWarranty &&
            typeof rawWarranty.id === "string" &&
            typeof rawWarranty.title === "string" &&
            Number.isFinite(Number(rawWarranty.price)) &&
            Number(rawWarranty.price) > 0
              ? {
                  id: rawWarranty.id,
                  title: rawWarranty.title,
                  price: Number(rawWarranty.price),
                }
              : prev?.warrantyPackage;
          dedup.set(it.variantId, {
            productId: it.productId,
            slug: String(it.slug || ""),
            variantId: it.variantId,
            sku: String(it.sku || ""),
            productName: it.productName,
            variantLabel: String(it.variantLabel || ""),
            imageUrl: String(it.imageUrl || ""),
            unitPrice: price,
            originalPrice: Number.isFinite(Number(it.originalPrice)) ? Number(it.originalPrice) : price,
            quantity: Math.min(99, (prev?.quantity || 0) + qty),
            warrantyPackage: cleanWarranty,
          });
        }
      }
      setCart(Array.from(dedup.values()));
    }

    const savedCompare = readStorageJson<unknown>("cps_compare");
    if (Array.isArray(savedCompare)) {
      const cleanCompare = Array.from(
        new Set(savedCompare.filter((s): s is string => typeof s === "string" && s.trim().length > 0))
      ).slice(0, 3);
      setCompareSlugs(cleanCompare);
    }

    const savedWish = readStorageJson<unknown>("cps_wishlist");
    if (Array.isArray(savedWish)) {
      const cleanWish = Array.from(
        new Set(savedWish.filter((s): s is string => typeof s === "string" && s.trim().length > 0))
      );
      setWishlistIds(cleanWish);
    }

    try {
      const savedVoucher = localStorage.getItem("cps_voucher");
      if (savedVoucher) setAppliedVoucherCodeState(savedVoucher.trim().toUpperCase());

      const savedCity = localStorage.getItem("cps_city") as CityName | null;
      if (savedCity && VALID_CITIES.has(savedCity)) {
        setSelectedCity(savedCity);
      }

      // Clean legacy insecure numeric key if present
      localStorage.removeItem("cps_trade_in");
    } catch {
      // ignore storage errors
    }

    const savedSession = readStorageJson<Partial<TradeInSession>>("cps_trade_in_session");
    if (
      savedSession &&
      typeof savedSession.estimateId === "string" &&
      savedSession.estimateId.trim() &&
      typeof savedSession.totalCredit === "number" &&
      Number.isFinite(savedSession.totalCredit) &&
      savedSession.totalCredit > 0
    ) {
      setTradeInSessionState({
        estimateId: savedSession.estimateId,
        deviceName: String(savedSession.deviceName || "Thiết bị cũ"),
        storage: String(savedSession.storage || "256GB"),
        aiGrade: String(savedSession.aiGrade || "Loại 1"),
        estimatedValue: Math.max(0, Number(savedSession.estimatedValue) || 0),
        bonusSubsidy: Math.max(0, Number(savedSession.bonusSubsidy) || 0),
        totalCredit: Math.max(0, Number(savedSession.totalCredit) || 0),
      });
    }

    // Mark hydrated in React state so persistence effects ONLY fire AFTER hydrated values commit!
    setHydrated(true);
  }, [refreshAuth]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cps_cart", JSON.stringify(cart));
    } catch {
      // ignore
    }
    if (cart.length === 0) {
      setTradeInSessionState(null);
      setAppliedVoucherCodeState("");
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cps_compare", JSON.stringify(compareSlugs));
    } catch {
      // ignore
    }
  }, [compareSlugs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cps_wishlist", JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cps_city", selectedCity);
    } catch {
      // ignore
    }
  }, [selectedCity, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cps_voucher", appliedVoucherCode);
      if (tradeInSession) {
        localStorage.setItem("cps_trade_in_session", JSON.stringify(tradeInSession));
      } else {
        localStorage.removeItem("cps_trade_in_session");
      }
    } catch {
      // ignore
    }
  }, [appliedVoucherCode, tradeInSession, hydrated]);

  const setAppliedVoucherCode = useCallback((code: string) => {
    setAppliedVoucherCodeState(String(code || "").trim().toUpperCase());
  }, []);

  const setTradeInSession = useCallback((session: TradeInSession | null) => {
    if (
      !session ||
      !session.estimateId?.trim() ||
      !Number.isFinite(session.totalCredit) ||
      session.totalCredit <= 0
    ) {
      setTradeInSessionState(null);
      return;
    }
    setTradeInSessionState(session);
  }, []);

  const tradeInCredit = tradeInSession?.totalCredit ?? 0;

  const setTradeInCredit = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) {
      setTradeInSessionState(null);
    }
  }, []);

  const switchDemoUser = useCallback(
    async (preset: "svip" | "smem" | "admin"): Promise<boolean> => {
      try {
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "demo", preset }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.user) {
          setUser(data.user);
          setTradeInSessionState(null);
          notify(`Đã chuyển sang tài khoản: ${data.user.name}`, "info");
          return true;
        }
        notify(data.error || "Không thể chuyển đổi tài khoản demo lúc này", "error");
        return false;
      } catch {
        notify("Lỗi kết nối khi chuyển tài khoản", "error");
        return false;
      }
    },
    [notify]
  );

  const logout = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (!res.ok) {
        notify("Không thể đăng xuất lúc này — vui lòng thử lại", "error");
        return;
      }
      setUser(null);
      setTradeInSessionState(null);
      notify("Đã đăng xuất tài khoản", "info");
    } catch {
      notify("Lỗi kết nối khi đăng xuất", "error");
    }
  }, [notify]);

  const addToCart = useCallback(
    (item: CartItem) => {
      const addQty = Number.isInteger(item.quantity) && item.quantity >= 1 ? item.quantity : 1;
      setCart((prev) => {
        const existing = prev.find((c) => c.variantId === item.variantId);
        if (existing) {
          return prev.map((c) =>
            c.variantId === item.variantId
              ? {
                  ...c,
                  unitPrice: item.unitPrice,
                  originalPrice: item.originalPrice,
                  warrantyPackage: item.warrantyPackage ?? c.warrantyPackage,
                  quantity: Math.min(99, c.quantity + addQty),
                }
              : c
          );
        }
        return [...prev, { ...item, quantity: Math.min(99, addQty) }];
      });
      notify(
        item.warrantyPackage
          ? `Đã thêm "${item.productName.split("|")[0].trim()}" kèm ${item.warrantyPackage.title.slice(0, 32)}...`
          : `Đã thêm "${item.productName.split("|")[0].trim()}" vào giỏ hàng`
      );
    },
    [notify]
  );

  const addProductQuickToCart = useCallback(
    (product: ProductRecord, variantIdx = 0) => {
      const preferred = product.variants[variantIdx];
      const v =
        preferred && preferred.stockTotal > 0
          ? preferred
          : product.variants.find((item) => item.stockTotal > 0);
      if (!v) {
        notify(`"${product.name.split("|")[0].trim()}" hiện tạm hết hàng`, "error");
        return;
      }
      const unitPrice = getEffectiveVariantPrice(product, v.price);
      addToCart({
        productId: product.id,
        slug: product.slug,
        variantId: v.id,
        sku: v.sku,
        productName: product.name,
        variantLabel: `${v.storage} - ${v.colorName}`,
        imageUrl: v.imageUrl || product.thumbnail,
        unitPrice,
        originalPrice: v.originalPrice,
        quantity: 1,
      });
    },
    [addToCart, notify]
  );

  const updateCartQty = useCallback((variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.variantId === variantId
            ? { ...item, quantity: Math.min(99, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const updateCartItemWarranty = useCallback(
    (variantId: string, warranty?: WarrantyPackageSelection) => {
      setCart((prev) =>
        prev.map((item) =>
          item.variantId === variantId ? { ...item, warrantyPackage: warranty } : item
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  }, []);

  const removeCartItems = useCallback((variantIds: string[]) => {
    const idSet = new Set(variantIds);
    setCart((prev) => prev.filter((item) => !idSet.has(item.variantId)));
  }, []);

  const syncCartWithCatalog = useCallback((products: ProductRecord[]) => {
    if (!Array.isArray(products) || products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const validSlugs = new Set(products.map((p) => p.slug));

    setCart((prev) => {
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        const prod = byId.get(item.productId);
        if (!prod) {
          changed = true;
          continue;
        }
        const variant = prod.variants.find((v) => v.id === item.variantId);
        if (!variant || variant.stockTotal <= 0) {
          changed = true;
          continue;
        }
        const livePrice = getEffectiveVariantPrice(prod, variant.price);
        const liveOrig = Math.max(livePrice, variant.originalPrice);
        const liveQty = Math.min(item.quantity, Math.max(1, variant.stockTotal));
        const liveCare = item.warrantyPackage
          ? findCarePackageForProduct(prod, livePrice, item.warrantyPackage.id)
          : null;
        const liveWarranty = liveCare
          ? { id: liveCare.id, title: liveCare.title, price: liveCare.price }
          : undefined;

        if (
          item.unitPrice !== livePrice ||
          item.originalPrice !== liveOrig ||
          item.productName !== prod.name ||
          item.quantity !== liveQty ||
          item.imageUrl !== (variant.imageUrl || prod.thumbnail) ||
          item.warrantyPackage?.price !== liveWarranty?.price
        ) {
          changed = true;
        }
        next.push({
          ...item,
          slug: prod.slug,
          productName: prod.name,
          variantLabel: `${variant.storage} - ${variant.colorName}`,
          imageUrl: variant.imageUrl || prod.thumbnail,
          unitPrice: livePrice,
          originalPrice: liveOrig,
          quantity: liveQty,
          warrantyPackage: liveWarranty,
        });
      }
      return changed ? next : prev;
    });

    setWishlistIds((prev) => {
      const next = prev.filter((id) => byId.has(id));
      return next.length === prev.length ? prev : next;
    });
    setCompareSlugs((prev) => {
      const next = prev.filter((slug) => validSlugs.has(slug));
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedVoucherCodeState("");
    setTradeInSessionState(null);
  }, []);

  const toggleCompare = useCallback(
    (slug: string, name?: string) => {
      setCompareSlugs((prev) => {
        if (prev.includes(slug)) {
          return prev.filter((s) => s !== slug);
        }
        if (prev.length >= 3) {
          notify("Chỉ so sánh tối đa 3 sản phẩm cùng lúc", "error");
          return prev;
        }
        notify(`Đã thêm ${name ? name.split("|")[0].trim() : "sản phẩm"} vào danh sách so sánh`, "info");
        return [...prev, slug];
      });
    },
    [notify]
  );

  const clearCompare = useCallback(() => setCompareSlugs([]), []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const openAiWithPrompt = useCallback((prompt: string) => {
    setPendingAiPrompt(prompt);
    setAiDockOpen(true);
  }, []);

  const clearPendingAiPrompt = useCallback(() => setPendingAiPrompt(""), []);

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () =>
      cart.reduce(
        (s, i) => s + (i.unitPrice + (i.warrantyPackage?.price || 0)) * i.quantity,
        0
      ),
    [cart]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshAuth,
        switchDemoUser,
        logout,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        addProductQuickToCart,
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
        tradeInCredit,
        setTradeInCredit,
        compareSlugs,
        toggleCompare,
        clearCompare,
        wishlistIds,
        toggleWishlist,
        selectedCity,
        setSelectedCity,
        aiDockOpen,
        setAiDockOpen,
        pendingAiPrompt,
        openAiWithPrompt,
        clearPendingAiPrompt,
        visualSearchOpen,
        setVisualSearchOpen,
        notify,
      }}
    >
      {children}

      {/* Global Floating Toasts */}
      <div className="fixed top-[106px] md:top-[132px] right-4 z-[1400] flex flex-col gap-2 pointer-events-none max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold border pointer-events-auto transition-all ${
              t.tone === "error"
                ? "bg-[#990011] text-white border-red-400"
                : t.tone === "info"
                ? "bg-[#1e478a] text-white border-blue-400"
                : "bg-zinc-900 text-white border-zinc-700"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
