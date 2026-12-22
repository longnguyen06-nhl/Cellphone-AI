import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPaymentGatewaysStatus, getPublicOrigin } from "@/lib/payment/gateway";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  const isAdmin = user?.role === "ADMIN";
  const allGateways = getPaymentGatewaysStatus();
  const anyLiveGateway = allGateways.some((g) => g.configured);

  if (!isAdmin) {
    // Public checkout only receives minimal non-sensitive readiness flags
    return NextResponse.json(
      {
        ok: true,
        anyLiveGateway,
        activeCount: allGateways.filter((g) => g.configured).length,
        totalCount: allGateways.length,
        gateways: allGateways.map((g) => ({
          id: g.id,
          name: g.name,
          configured: g.configured,
          mode: g.mode,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const origin = getPublicOrigin(req);
  const gateways = allGateways.map((g) => ({
    ...g,
    webhookUrl: `${origin}${g.webhookPath}`,
    returnUrl: g.returnPath ? `${origin}${g.returnPath}` : undefined,
  }));

  return NextResponse.json(
    {
      ok: true,
      origin,
      anyLiveGateway,
      activeCount: gateways.filter((g) => g.configured).length,
      totalCount: gateways.length,
      gateways,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
