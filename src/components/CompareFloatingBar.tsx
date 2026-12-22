"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Scale, Sparkles, X } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export function CompareFloatingBar() {
  const pathname = usePathname();
  const { compareSlugs, clearCompare } = useApp();
  if (compareSlugs.length === 0 || pathname === "/so-sanh") return null;

  return (
    <div className="fixed bottom-4 left-3 sm:left-1/2 sm:-translate-x-1/2 z-[950] bg-zinc-900 text-white rounded-2xl shadow-2xl border border-zinc-700 px-3.5 py-2.5 flex items-center gap-2.5 sm:gap-3 max-w-[calc(100vw-92px)] sm:max-w-[95vw]">
      <div className="flex items-center gap-2 text-xs min-w-0">
        <Scale className="w-4 h-4 text-[#FFFDBC] shrink-0" />
        <span className="truncate">
          Đã chọn <strong>{compareSlugs.length}/3</strong> sản phẩm
        </span>
      </div>
      <Link
        href={`/so-sanh?items=${encodeURIComponent(compareSlugs.join(","))}`}
        className="px-3 py-1.5 rounded-xl bg-[#d70018] hover:bg-[#990011] text-white text-xs font-bold flex items-center gap-1.5 transition shrink-0"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#FFFDBC]" />
        <span>So sánh AI</span>
      </Link>
      <button
        type="button"
        onClick={clearCompare}
        title="Bỏ chọn tất cả"
        aria-label="Bỏ chọn tất cả sản phẩm so sánh"
        className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
