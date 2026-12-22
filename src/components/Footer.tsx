"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProvider";
import { CPS_MEDIA } from "@/data/cellphones-media";

export function Footer() {
  const { notify } = useApp();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), phone: phone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || "Vui lòng kiểm tra lại địa chỉ Email", "error");
        return;
      }
      notify(data.message || "Đã đăng ký nhận thông tin khuyến mãi & voucher Smember thành công!");
      setEmail("");
      setPhone("");
    } catch {
      notify("Lỗi kết nối — vui lòng thử lại sau", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="mt-12 bg-[#f7f7f8] border-t border-zinc-200 text-zinc-700">
      <div className="cps-container py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Col 1: Hotlines, Real Payment Logos, Newsletter */}
        <div>
          <h4 className="font-bold text-sm text-zinc-900 mb-2">Tổng đài hỗ trợ miễn phí</h4>
          <ul className="text-xs space-y-1.5 text-zinc-600">
            <li>
              Mua hàng - bảo hành <strong className="text-zinc-900">1800.2097</strong> (7h30 - 22h00)
            </li>
            <li>
              Khiếu nại <strong className="text-zinc-900">1800.2063</strong> (8h00 - 21h30)
            </li>
          </ul>

          <h4 className="font-bold text-sm text-zinc-900 mt-4 mb-2">Phương thức thanh toán</h4>
          <div className="flex flex-wrap gap-1.5">
            {CPS_MEDIA.paymentLogos.map((p) => (
              <div
                key={p.name}
                className="h-7 px-1.5 rounded border border-zinc-200 bg-white flex items-center justify-center"
              >
                <img
                  src={p.src}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="h-5 w-auto object-contain"
                  loading="lazy"
                />
              </div>
            ))}
          </div>

          <h4 className="font-bold text-xs uppercase text-zinc-900 mt-4 mb-1">
            Đăng ký nhận tin khuyến mãi
          </h4>
          <p className="text-[11px] text-[#d70018] font-semibold mb-2">
            Nhận ngay voucher 10% áp dụng cho khách hàng mới
          </p>
          <form onSubmit={handleSubscribe} className="space-y-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Nhập email của bạn"
              className="w-full h-9 px-3 rounded-lg bg-white border border-zinc-200 text-xs focus:outline-none focus:border-[#d70018]"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Nhập số điện thoại của bạn"
              className="w-full h-9 px-3 rounded-lg bg-white border border-zinc-200 text-xs focus:outline-none focus:border-[#d70018]"
            />
            <button
              type="submit"
              className="w-full h-9 rounded-lg bg-[#d70018] hover:bg-[#990011] text-white text-xs font-bold uppercase transition cursor-pointer"
            >
              Đăng ký ngay
            </button>
          </form>
        </div>

        {/* Col 2: Thông tin và chính sách */}
        <div>
          <h4 className="font-bold text-sm text-zinc-900 mb-2.5">Thông tin về chính sách</h4>
          <ul className="text-xs space-y-2 text-zinc-600">
            <li><Link href="/tim-kiem" className="hover:text-[#d70018]">Mua hàng và thanh toán Online</Link></li>
            <li><Link href="/tim-kiem" className="hover:text-[#d70018]">Mua hàng trả góp Online 0%</Link></li>
            <li><Link href="/tra-cuu-don-hang" className="hover:text-[#d70018]">Chính sách giao hàng nhanh 2 Giờ</Link></li>
            <li><Link href="/tra-cuu-don-hang" className="hover:text-[#d70018]">Tra điểm Smember & Ưu đãi S-VIP</Link></li>
            <li><Link href="/bao-hanh" className="hover:text-[#d70018]">Tra thông tin bảo hành chính hãng IMEI</Link></li>
            <li><Link href="/thu-cu-doi-moi" className="hover:text-[#d70018]">Chính sách Thu cũ đổi mới AI Vision</Link></li>
            <li><Link href="/so-sanh" className="hover:text-[#d70018]">So sánh sản phẩm & Chấm điểm AI Fit Score</Link></li>
            <li><Link href="/admin" className="text-[#d70018] font-bold hover:underline">Cổng Quản trị Admin AI BI →</Link></li>
          </ul>
        </div>

        {/* Col 3: Dịch vụ, QR App Download & Định giá máy */}
        <div>
          <h4 className="font-bold text-sm text-zinc-900 mb-2.5">Dịch vụ và thông tin khác</h4>
          <ul className="text-xs space-y-2 text-zinc-600">
            <li><Link href="/admin" className="hover:text-[#d70018]">Khách hàng doanh nghiệp (B2B)</Link></li>
            <li><Link href="/tim-kiem?flashSale=true" className="hover:text-[#d70018]">Ưu đãi thanh toán & Flash Sale</Link></li>
            <li><Link href="/bao-hanh" className="hover:text-[#d70018]">Dịch vụ bảo hành điện thoại - CareS</Link></li>
            <li><Link href="/thu-cu-doi-moi" className="hover:text-[#d70018]">Định giá máy chuyên sâu bằng AI</Link></li>
          </ul>

          <h4 className="font-bold text-xs text-zinc-900 mt-4 mb-2">
            Mua sắm dễ dàng cùng app CellphoneS
          </h4>
          <div className="flex items-center gap-2.5">
            <img
              src={CPS_MEDIA.appQr}
              alt="QR App CellphoneS"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-lg border border-zinc-200 bg-white p-1 object-contain"
              loading="lazy"
            />
            <div className="flex flex-col gap-1.5">
              <img
                src={CPS_MEDIA.googlePlay}
                alt="Google Play"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain"
                loading="lazy"
              />
              <img
                src={CPS_MEDIA.appStore}
                alt="App Store"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        {/* Col 4: Kết nối & Website thành viên thật */}
        <div>
          <h4 className="font-bold text-sm text-zinc-900 mb-2.5">Kết nối với CellphoneS</h4>
          <div className="flex items-center gap-2">
            {CPS_MEDIA.socialLogos.map((s) => (
              <span
                key={s.name}
                className="w-9 h-8 rounded-lg bg-white border border-zinc-200 flex items-center justify-center p-1"
                title={s.name}
              >
                <img
                  src={s.src}
                  alt={s.name}
                  referrerPolicy="no-referrer"
                  className="max-h-6 w-auto object-contain"
                  loading="lazy"
                />
              </span>
            ))}
          </div>

          <h4 className="font-bold text-sm text-zinc-900 mt-4 mb-2.5">Website thành viên</h4>
          <div className="space-y-2.5">
            {CPS_MEDIA.memberSites.map((m) => (
              <div key={m.label} className="space-y-0.5">
                <p className="text-[11px] text-zinc-500">{m.label}</p>
                <img
                  src={m.src}
                  alt={m.label}
                  referrerPolicy="no-referrer"
                  className="h-6 w-auto object-contain"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Legal, Badges & Academic Disclaimer Strip */}
      <div className="bg-[#f2f2f3] border-t border-zinc-200 py-4 text-center text-[11px] text-zinc-500 px-3">
        <div className="cps-container space-y-2">
          <div className="flex items-center justify-center gap-3">
            <img
              src={CPS_MEDIA.boCongThuong}
              alt="Đã thông báo Bộ Công Thương"
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain"
            />
            <img
              src={CPS_MEDIA.dmca}
              alt="DMCA Protected"
              referrerPolicy="no-referrer"
              className="h-6 w-auto object-contain"
            />
          </div>
          <p className="font-semibold text-zinc-700">
            CellphoneS AI — Sản phẩm học tập phục vụ Bài tập lớn môn Phát triển Dự án Công nghệ Thông tin
          </p>
          <p>
            Giao diện tái hiện chuẩn cellphones.com.vn kết hợp hệ sinh thái 10 nhóm tính năng Hybrid AI (Google Gemini + PostgreSQL/pgvector + Thuật toán Scoring & Forecasting). Không sử dụng cho mục đích thương mại.
          </p>
        </div>
      </div>
    </footer>
  );
}
