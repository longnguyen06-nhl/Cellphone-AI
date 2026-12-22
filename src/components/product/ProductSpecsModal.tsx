"use client";

import React from "react";
import Link from "next/link";
import { Scale, Sparkles, X } from "lucide-react";

interface ProductSpecsModalProps {
  open: boolean;
  productName: string;
  specEntries: [string, string][];
  compareHref: string;
  onClose: () => void;
  onTriggerAiExplain: () => void;
}

export function ProductSpecsModal({
  open,
  productName,
  specEntries,
  compareHref,
  onClose,
  onTriggerAiExplain,
}: ProductSpecsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thông số kỹ thuật đầy đủ"
      onClick={onClose}
      className="fixed inset-0 z-[1300] bg-black/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-[16px] w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-3.5 border-b border-[#e4e4e7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="text-[15px] font-bold text-[#18181b]">
              Thông số kỹ thuật — {productName}
            </h3>
            <p className="text-[11.5px] text-[#71717a]">
              Đầy đủ {specEntries.length} hạng mục thông số từ nhà sản xuất
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng bảng thông số"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-zinc-100 flex items-center justify-center text-[#52525b] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-[12px] border border-[#e4e4e7] overflow-hidden bg-white">
            <table className="w-full border-collapse">
              <tbody>
                {specEntries.map(([k, v], i) => {
                  const isLast = i === specEntries.length - 1;
                  return (
                    <tr key={k}>
                      <td
                        className={`w-[38%] px-4 py-3 text-[13px] font-medium text-[#3f3f46] bg-[#f7f7f8] border-r border-[#e4e4e7] align-top ${
                          isLast ? "" : "border-b"
                        }`}
                      >
                        {k}
                      </td>
                      <td
                        className={`px-4 py-3 text-[13px] text-[#18181b] bg-white align-top ${
                          isLast ? "" : "border-b border-[#e4e4e7]"
                        }`}
                      >
                        {v}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={compareHref}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#2563eb] text-[#2563eb] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#eff6ff]"
            >
              <Scale className="w-4 h-4" />
              <span>So sánh với sản phẩm cùng nhóm</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                onClose();
                document.getElementById("ai-fit-specs")?.scrollIntoView({ behavior: "smooth" });
                onTriggerAiExplain();
              }}
              className="px-3.5 py-2 rounded-lg bg-[#18181b] hover:bg-[#d70018] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FFFDBC]" />
              <span>AI Dịch thông số dễ hiểu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
