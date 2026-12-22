import { NextResponse } from "next/server";
import { getDataMode, getProducts } from "@/lib/data-store";
import { getGeminiModel, isGeminiConfigured } from "@/lib/ai/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  const [dataMode, products] = await Promise.all([getDataMode(), getProducts()]);
  return NextResponse.json(
    {
      ok: true,
      dataMode,
      aiMode: isGeminiConfigured() ? "gemini-live" : "hybrid-fallback",
      geminiModel: getGeminiModel(),
      productCount: products.length,
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
