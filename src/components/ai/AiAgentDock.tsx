"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  ChevronUp,
  Mic,
  MicOff,
  Send,
  ShoppingCart,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  ArrowRight,
  Wrench,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { ProductRecord } from "@/types";
import { formatVnd } from "@/lib/format";
import { CPS_MEDIA } from "@/data/cellphones-media";

interface ChatAction {
  type:
    | "NONE"
    | "ADD_TO_CART"
    | "COMPARE"
    | "APPLY_VOUCHER"
    | "OPEN_TRADE_IN"
    | "TRACK_ORDER"
    | "OPEN_WARRANTY";
  productIds?: string[];
  voucherCode?: string;
  orderCode?: string;
  label?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  products?: ProductRecord[];
  action?: ChatAction;
  followUpSuggestions?: string[];
  aiMode?: string;
  detectedIntent?: string;
}

const STARTER_PROMPTS = [
  "Tầm 15 triệu chọn điện thoại pin trâu, chụp ảnh đẹp",
  "Tư vấn laptop học lập trình dưới 25 triệu",
  "So sánh iPhone 18 Pro và Galaxy S26 Ultra",
  "Đang có mã giảm giá nào hời nhất?",
];

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onstart: () => void;
  onend: () => void;
  onerror: () => void;
  onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
  start: () => void;
  stop: () => void;
}

export function AiAgentDock() {
  const router = useRouter();
  const {
    aiDockOpen,
    setAiDockOpen,
    pendingAiPrompt,
    clearPendingAiPrompt,
    cart,
    compareSlugs,
    addProductQuickToCart,
    setAppliedVoucherCode,
    notify,
  } = useApp();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Chào anh/chị! Em là **S-Ant AI** — Trợ lý tư vấn mua sắm & chăm sóc khách hàng của **CellphoneS** 👋\n\nAnh/chị đang tìm **điện thoại, laptop, tai nghe hay phụ kiện** tầm giá bao nhiêu? Cứ nhắn hoặc bấm **Mic nói tự nhiên**, em sẽ lọc ngay deal hời nhất kèm **mã giảm giá, trả góp 0% và thu cũ trợ giá** ạ!",
      followUpSuggestions: STARTER_PROMPTS.slice(0, 3),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [mascotMinimized, setMascotMinimized] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const msgCounterRef = useRef(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);

  const nextMsgId = (prefix: string) => {
    msgCounterRef.current += 1;
    return `${prefix}-${Date.now()}-${msgCounterRef.current}`;
  };

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, aiDockOpen]);

  // Cancel TTS / Voice recognition cleanly when drawer closes or TTS turns off
  useEffect(() => {
    if ((!ttsEnabled || !aiDockOpen) && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (!aiDockOpen) {
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
    }
  }, [ttsEnabled, aiDockOpen]);

  const sendingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim().slice(0, 600);
    if (!clean || loading || sendingRef.current) return;
    sendingRef.current = true;

    const userMsg: ChatMessage = {
      id: nextMsgId("u"),
      role: "user",
      content: clean,
    };
    const historySnapshot = [...messages, userMsg]
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const cartSummary =
        cart.length > 0
          ? cart.map((c) => `${c.productName} (${c.variantLabel}) x${c.quantity}`).join(", ")
          : "Trống";

      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          history: historySnapshot.slice(0, -1),
          cartSummary,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextMsgId("err"),
            role: "assistant",
            content:
              data.error ||
              "Dạ yêu cầu vừa rồi chưa xử lý được, anh/chị thử gửi lại ngắn gọn giúp em nhé!",
          },
        ]);
        return;
      }

      const botMsg: ChatMessage = {
        id: nextMsgId("a"),
        role: "assistant",
        content:
          data.reply ||
          "Dạ em chưa xử lý được câu hỏi này, anh/chị thử nhắn cụ thể nhu cầu giúp em nhé.",
        products: Array.isArray(data.products) ? data.products : undefined,
        action: data.action,
        followUpSuggestions: Array.isArray(data.followUpSuggestions)
          ? data.followUpSuggestions
          : undefined,
        aiMode: data.aiMode,
        detectedIntent: data.detectedIntent,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (ttsEnabled && typeof window !== "undefined" && "speechSynthesis" in window && data.reply) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(
            String(data.reply).replace(/\*\*/g, "").slice(0, 260)
          );
          utter.lang = "vi-VN";
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore speech errors
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId("err"),
          role: "assistant",
          content: "Dạ kết nối tới S-Ant AI đang tạm gián đoạn, anh/chị vui lòng thử gửi lại sau vài giây ạ.",
        },
      ]);
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (aiDockOpen && pendingAiPrompt && !loading) {
      const prompt = pendingAiPrompt;
      clearPendingAiPrompt();
      void sendMessage(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiDockOpen, pendingAiPrompt, loading]);

  const toggleVoice = () => {
    if (listening && speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      notify("Trình duyệt chưa hỗ trợ nhập giọng nói — anh/chị vui lòng gõ câu hỏi nhé", "info");
      return;
    }

    try {
      const rec = new SpeechRec() as SpeechRecognitionLike;
      speechRecRef.current = rec;
      rec.lang = "vi-VN";
      rec.interimResults = false;
      rec.onstart = () => setListening(true);
      rec.onend = () => {
        setListening(false);
        speechRecRef.current = null;
      };
      rec.onerror = () => {
        setListening(false);
        speechRecRef.current = null;
        notify("Không thu được giọng nói — anh/chị kiểm tra quyền Micro hoặc nhập văn bản nhé", "info");
      };
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        if (spoken.trim()) {
          void sendMessage(spoken);
        }
      };
      rec.start();
    } catch {
      setListening(false);
      speechRecRef.current = null;
    }
  };

  const executeToolAction = (msg: ChatMessage) => {
    const act = msg.action;
    if (!act || act.type === "NONE") return;

    if (act.type === "ADD_TO_CART") {
      const targetId = act.productIds?.[0];
      const target = targetId
        ? msg.products?.find((p) => p.id === targetId)
        : msg.products?.[0];
      if (!target) {
        notify("Không tìm thấy sản phẩm tương ứng — anh/chị bấm trực tiếp nút giỏ hàng trên thẻ sản phẩm nhé", "info");
        return;
      }
      const hasStock = target.variants.some((v) => v.stockTotal > 0);
      if (!hasStock) {
        notify(`Mẫu "${target.name.split("|")[0].trim()}" hiện tạm hết hàng — anh/chị chọn mẫu khác nhé`, "error");
        return;
      }
      addProductQuickToCart(target, 0);
    } else if (act.type === "COMPARE") {
      const idOrder = act.productIds || [];
      const fromIds = idOrder
        .map((id) => msg.products?.find((p) => p.id === id)?.slug)
        .filter((s): s is string => Boolean(s));
      const slugs =
        fromIds.length >= 2
          ? fromIds.slice(0, 3)
          : (msg.products || []).slice(0, 3).map((p) => p.slug);
      setAiDockOpen(false);
      router.push(`/so-sanh${slugs.length ? `?items=${encodeURIComponent(slugs.join(","))}` : ""}`);
    } else if (act.type === "APPLY_VOUCHER") {
      const code = act.voucherCode || "CELLPHONESAI";
      setAppliedVoucherCode(code);
      if (cart.length === 0) {
        notify(`Đã lưu sẵn mã ${code} — anh/chị thêm sản phẩm vào giỏ để tự động trừ tiền nhé!`, "info");
      } else {
        notify(`Đã tự động áp mã giảm giá ${code} vào giỏ hàng!`);
        setAiDockOpen(false);
        router.push("/gio-hang");
      }
    } else if (act.type === "OPEN_TRADE_IN") {
      setAiDockOpen(false);
      router.push("/thu-cu-doi-moi");
    } else if (act.type === "OPEN_WARRANTY") {
      setAiDockOpen(false);
      router.push("/bao-hanh");
    } else if (act.type === "TRACK_ORDER") {
      setAiDockOpen(false);
      router.push(`/tra-cuu-don-hang${act.orderCode ? `?q=${encodeURIComponent(act.orderCode)}` : ""}`);
    }
  };

  const renderMarkdownLite = (text: string) => {
    return text.split("\n").map((line, i) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <p key={i} className={i > 0 ? "mt-1" : ""}>
          {parts.map((part, j) =>
            part.startsWith("**") && part.endsWith("**") ? (
              <strong key={j} className="font-bold text-zinc-900">
                {part.slice(2, -2)}
              </strong>
            ) : (
              <React.Fragment key={j}>{part}</React.Fragment>
            )
          )}
        </p>
      );
    });
  };

  return (
    <>
      {/* Floating CellphoneS Bottom-Right Chrome: S-Ant Mascot + Lên đầu ^ Button */}
      {!aiDockOpen && (
        <div
          className={`fixed right-3 xl:right-5 z-[1100] flex flex-col items-end gap-2 transition-all ${
            compareSlugs.length > 0 ? "bottom-20 sm:bottom-3" : "bottom-3"
          }`}
        >
          {!mascotMinimized ? (
            <div className="relative group flex flex-col items-center">
              <button
                type="button"
                aria-label="Thu gọn S-Ant AI"
                onClick={(e) => {
                  e.stopPropagation();
                  setMascotMinimized(true);
                }}
                className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-full bg-zinc-700/85 hover:bg-zinc-900 text-white flex items-center justify-center shadow opacity-80 group-hover:opacity-100 transition cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setAiDockOpen(true)}
                aria-label="Mở trợ lý S-Ant AI"
                title="Mở S-Ant AI — Trợ lý mua sắm & săn deal thông minh"
                className="flex flex-col items-center cursor-pointer transition-transform hover:scale-105"
              >
                <img
                  src={CPS_MEDIA.floatingSAnt}
                  alt="S-Ant AI Hỗ trợ săn deal"
                  referrerPolicy="no-referrer"
                  onError={() => setMascotMinimized(true)}
                  className="w-[64px] h-[64px] object-contain drop-shadow-lg"
                />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMascotMinimized(false);
                setAiDockOpen(true);
              }}
              className="h-9 px-3 rounded-[8px] bg-[#d70018] hover:bg-[#990011] text-white text-xs font-bold shadow-lg flex items-center gap-1.5 cursor-pointer transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FFFDBC]" />
              <span>S-Ant AI</span>
            </button>
          )}

          {showScrollTop && (
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Lên đầu trang"
              className="h-9 px-3 rounded-[8px] bg-[#18181b]/95 hover:bg-black text-white text-xs font-semibold shadow-lg flex items-center gap-1 cursor-pointer transition"
            >
              <span>Lên đầu</span>
              <ChevronUp className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Expanded AI Agent Drawer */}
      {aiDockOpen && (
        <div className="fixed bottom-4 right-4 z-[1150] w-[400px] max-w-[calc(100vw-24px)] h-[600px] max-h-[calc(100vh-140px)] bg-white rounded-2xl shadow-2xl border border-zinc-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="cps-header-gradient text-white px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <Bot className="w-5 h-5 text-[#FFFDBC]" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <span>S-Ant AI · CellphoneS</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/90 text-white text-[9px] font-bold">
                    Trực tuyến 24/7
                  </span>
                </h3>
                <p className="text-[11px] text-white/90">
                  Tư vấn chọn máy chuẩn gu • Săn deal • Hỗ trợ kỹ thuật
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTtsEnabled((v) => !v)}
                title={ttsEnabled ? "Tắt đọc giọng nói" : "Bật đọc câu trả lời bằng giọng nói"}
                className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                aria-label="Đóng S-Ant AI"
                onClick={() => {
                  if (typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                  setAiDockOpen(false);
                }}
                className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f7f7f8]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed shadow-sm ${
                    m.role === "user"
                      ? "bg-[#d70018] text-white rounded-br-sm"
                      : "bg-white text-zinc-700 border border-zinc-200 rounded-bl-sm"
                  }`}
                >
                  {m.role === "assistant" && m.detectedIntent && (
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-zinc-400 border-b border-zinc-100 pb-1">
                      <span className="font-semibold text-[#d70018] truncate">
                        ✦ {m.detectedIntent}
                      </span>
                      <span className="shrink-0 text-zinc-400">CellphoneS CSKH</span>
                    </div>
                  )}

                  <div>{m.role === "user" ? m.content : renderMarkdownLite(m.content)}</div>

                  {/* Grounded Real Product Cards inside Chat */}
                  {m.products && m.products.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {m.products.map((prod) => {
                        const price =
                          prod.isFlashSale && prod.flashSalePrice
                            ? Math.min(prod.flashSalePrice, prod.basePrice)
                            : prod.basePrice;
                        const save = Math.max(0, prod.originalPrice - price);
                        return (
                          <div
                            key={prod.id}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-[#f7f7f8] border border-zinc-200"
                          >
                            <img
                              src={prod.thumbnail}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-lg bg-white object-contain p-1 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/san-pham/${prod.slug}`}
                                onClick={() => setAiDockOpen(false)}
                                className="text-[11.5px] font-bold text-zinc-900 hover:text-[#d70018] line-clamp-1"
                              >
                                {prod.name}
                              </Link>
                              <div className="flex items-baseline gap-1.5 flex-wrap">
                                <span className="text-[12px] font-extrabold text-[#c40016]">
                                  {formatVnd(price)}
                                </span>
                                {save >= 100_000 && (
                                  <span className="text-[10px] text-zinc-400 line-through">
                                    {formatVnd(prod.originalPrice)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => addProductQuickToCart(prod, 0)}
                              title="Thêm nhanh vào giỏ"
                              className="p-1.5 rounded-lg bg-[#d70018] hover:bg-[#990011] text-white shrink-0 cursor-pointer"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Tool Action CTA */}
                  {m.action && m.action.type !== "NONE" && (
                    <button
                      type="button"
                      onClick={() => executeToolAction(m)}
                      className="mt-2.5 w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-[#d70018] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#FFFDBC]" />
                      <span>{m.action.label || "Thực hiện ngay"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Follow-up Suggestion Chips */}
                {m.role === "assistant" && m.followUpSuggestions && m.followUpSuggestions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[95%]">
                    {m.followUpSuggestions.map((s, idx) => (
                      <button
                        key={`${m.id}-s-${idx}`}
                        type="button"
                        disabled={loading}
                        onClick={() => void sendMessage(s)}
                        className="px-2.5 py-1 rounded-full bg-white border border-zinc-200 hover:border-[#d70018] hover:text-[#d70018] text-[11px] text-zinc-600 transition cursor-pointer disabled:opacity-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 bg-white border border-zinc-200 rounded-xl px-3 py-2 w-fit">
                <span className="w-2 h-2 rounded-full bg-[#d70018] animate-bounce" />
                <span>S-Ant AI đang kiểm tra deal tốt nhất cho anh/chị...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Tech Support Shortcut Bar */}
          <div className="px-3 py-1.5 bg-white border-t border-zinc-100 flex items-center gap-1.5 overflow-x-auto text-[10.5px] shrink-0">
            <button
              type="button"
              onClick={() => void sendMessage("Máy sạc chậm và hơi nóng khi chơi game phải xử lý sao?")}
              className="px-2 py-1 rounded-md bg-[#dbe8fe] text-[#1e478a] font-semibold flex items-center gap-1 shrink-0 hover:bg-[#bfd7fe] cursor-pointer"
            >
              <Wrench className="w-3 h-3" /> Hỗ trợ kỹ thuật
            </button>
            <button
              type="button"
              onClick={() => void sendMessage("Hướng dẫn chuyển dữ liệu từ máy cũ sang máy mới")}
              className="px-2 py-1 rounded-md bg-zinc-100 text-zinc-700 font-medium shrink-0 hover:bg-zinc-200 cursor-pointer"
            >
              Chuyển dữ liệu
            </button>
            <button
              type="button"
              onClick={() => void sendMessage("Tôi muốn thu cũ đổi mới máy cũ")}
              className="px-2 py-1 rounded-md bg-[#fbe6e8] text-[#990011] font-semibold shrink-0 hover:bg-[#f3b0b7]/60 cursor-pointer"
            >
              Thu cũ lên đời
            </button>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-2.5 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={toggleVoice}
              title={listening ? "Bấm để dừng lắng nghe" : "Nói tiếng Việt với S-Ant AI"}
              className={`p-2 rounded-xl transition cursor-pointer ${
                listening
                  ? "bg-[#d70018] text-white animate-pulse"
                  : "bg-zinc-100 text-zinc-600 hover:bg-[#fbe6e8] hover:text-[#d70018]"
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              maxLength={600}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? "Đang lắng nghe giọng nói..."
                  : "Hỏi S-Ant AI chọn máy, săn deal, bảo hành..."
              }
              className="flex-1 h-9 px-3 rounded-xl bg-zinc-100 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#d70018]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-xl bg-[#d70018] hover:bg-[#990011] disabled:opacity-40 text-white cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
