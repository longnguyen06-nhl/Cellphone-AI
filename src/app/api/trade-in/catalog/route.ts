import { NextResponse } from "next/server";
import { TRADE_IN_BASE_PRICES } from "@/data/seed-extras";

export const dynamic = "force-dynamic";

export async function GET() {
  const maxBonusByBrand: Record<string, number> = {};
  let maxOverallBonus = 0;
  for (const item of TRADE_IN_BASE_PRICES) {
    const b = item.brand;
    maxBonusByBrand[b] = Math.max(maxBonusByBrand[b] || 0, item.bonusSubsidy);
    maxOverallBonus = Math.max(maxOverallBonus, item.bonusSubsidy);
  }
  return NextResponse.json(
    {
      devices: TRADE_IN_BASE_PRICES,
      maxBonusByBrand,
      maxOverallBonus,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
