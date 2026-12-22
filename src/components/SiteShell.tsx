"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AiAgentDock } from "@/components/ai/AiAgentDock";
import { VisualSearchModal } from "@/components/ai/VisualSearchModal";
import { CompareFloatingBar } from "@/components/CompareFloatingBar";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/dang-nhap";
  const isCheckoutPage = pathname === "/gio-hang";

  if (isAuthPage) {
    return <main className="flex-1 min-h-screen">{children}</main>;
  }

  return (
    <>
      <Header />
      <main
        className={`flex-1 pt-[100px] md:pt-[126px] ${
          isCheckoutPage ? "bg-[#f4f6f8]" : ""
        }`}
      >
        {children}
      </main>
      {!isCheckoutPage && <Footer />}
      <CompareFloatingBar />
      {!isCheckoutPage && <AiAgentDock />}
      <VisualSearchModal />
    </>
  );
}
