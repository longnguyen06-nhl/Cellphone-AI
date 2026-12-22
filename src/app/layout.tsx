import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { SiteShell } from "@/components/SiteShell";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CellphoneS — Hệ thống bán lẻ điện thoại, laptop, phụ kiện tích hợp AI",
  description:
    "Mua điện thoại, laptop, máy tính bảng, phụ kiện chính hãng giá tốt tích hợp 10 nhóm tính năng AI tư vấn, so sánh thông minh, thu cũ đổi mới qua ảnh và phân tích BI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={inter.variable}>
      <body className="min-h-screen flex flex-col bg-white text-zinc-900 antialiased">
        <AppProvider>
          <SiteShell>{children}</SiteShell>
        </AppProvider>
      </body>
    </html>
  );
}
