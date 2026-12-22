"use client";

import React from "react";
import { Banknote, Check, CreditCard, X } from "lucide-react";
import type { PaymentMethod } from "@/types";
import type { PaymentOptionItem } from "./types";

interface PaymentMethodModalProps {
  open: boolean;
  paymentOptions: PaymentOptionItem[];
  paymentMethod: PaymentMethod;
  onSelectMethod: (method: PaymentMethod) => void;
  onClose: () => void;
}

export function PaymentMethodModal({
  open,
  paymentOptions,
  paymentMethod,
  onSelectMethod,
  onClose,
}: PaymentMethodModalProps) {
  if (!open) return null;

  const setPaymentModalOpen = (v: boolean) => {
    if (!v) onClose();
  };
  const setPaymentMethod = onSelectMethod;

  return (
        <div
          className="fixed inset-0 z-[1250] bg-black/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPaymentModalOpen(false)}
        >
          <div
            className="bg-white rounded-t-[20px] sm:rounded-[16px] w-full max-w-[540px] max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-zinc-900">
                Chọn phương thức thanh toán
              </h3>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              <p className="text-[12px] font-bold text-zinc-500 uppercase tracking-wide">
                Khả dụng
              </p>
              {paymentOptions.map((opt) => {
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`w-full p-3.5 rounded-[12px] border text-left flex items-center gap-3.5 cursor-pointer transition ${
                      active
                        ? "border-[#d70018] bg-[#fff5f6]"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <div className="w-[44px] h-[44px] rounded-[10px] border border-zinc-200 bg-white flex items-center justify-center p-1.5 shrink-0">
                      {opt.logo ? (
                        <img
                          src={opt.logo}
                          alt={opt.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : opt.icon === "cod" ? (
                        <Banknote className="w-6 h-6 text-[#d70018]" />
                      ) : (
                        <CreditCard className="w-6 h-6 text-[#2570eb]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13.5px] font-bold text-zinc-900">{opt.title}</span>
                        {opt.secondaryLogo && (
                          <img
                            src={opt.secondaryLogo}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-4 w-auto object-contain"
                          />
                        )}
                      </div>
                      <p className="text-[11.5px] text-zinc-500 mt-0.5">{opt.subtitle}</p>
                      {opt.promoBadge && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#fbe6e8] text-[#d70018] text-[10.5px] font-bold">
                          {opt.promoBadge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        active ? "border-[#d70018] bg-[#d70018] text-white" : "border-zinc-300"
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 border-t border-zinc-200 bg-white">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="w-full h-[44px] rounded-[8px] bg-[#d70018] hover:bg-[#b80014] text-white text-[14.5px] font-bold cursor-pointer"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
  );
}
