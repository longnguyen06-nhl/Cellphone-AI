import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { findWarranty } from "@/lib/data-store";

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return "Khách hàng";
  return `${parts[0]} *** ${parts[parts.length - 1]}`;
}

function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length < 7) return "***";
  return `${d.slice(0, 3)}****${d.slice(-3)}`;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  // Never dump all customer warranties/PII on empty or tiny substring query!
  if (q.length < 8) {
    return NextResponse.json({ records: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const user = await getCurrentUser();
  const isAdmin = user?.role === "ADMIN";
  const all = await findWarranty(q);

  const normalized = q.toLowerCase();
  const exact = all.filter(
    (w) =>
      w.imei.toLowerCase() === normalized ||
      (w.serialNumber || "").toLowerCase() === normalized ||
      w.customerPhone.replace(/\s+/g, "").toLowerCase() === normalized.replace(/\s+/g, "")
  );

  const records = isAdmin
    ? exact
    : exact.map((w) => ({
        ...w,
        customerName: maskName(w.customerName),
        customerPhone: maskPhone(w.customerPhone),
      }));

  return NextResponse.json({ records }, { headers: { "Cache-Control": "no-store" } });
}
