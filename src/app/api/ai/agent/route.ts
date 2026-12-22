import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runShoppingAgent } from "@/lib/ai/services";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ" }, { status: 400 });
  }

  try {
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Vui lòng nhập câu hỏi cho S-Ant AI" }, { status: 400 });
    }
    if (message.length > 800) {
      return NextResponse.json(
        { error: "Tin nhắn hơi dài (tối đa 800 ký tự) — anh/chị rút gọn giúp em nhé!" },
        { status: 400 }
      );
    }

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter(
            (h): h is { role: "user" | "assistant"; content: string } =>
              Boolean(
                h &&
                  typeof h === "object" &&
                  ((h as { role?: unknown }).role === "user" ||
                    (h as { role?: unknown }).role === "assistant") &&
                  typeof (h as { content?: unknown }).content === "string"
              )
          )
          .map((h) => ({
            role: h.role,
            content: h.content.slice(0, h.role === "assistant" ? 1000 : 500),
          }))
      : [];

    const user = await getCurrentUser();
    const result = await runShoppingAgent({
      message,
      history: safeHistory,
      cartSummary: body.cartSummary ? String(body.cartSummary).slice(0, 400) : undefined,
      currentUserId: user?.id,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xử lý S-Ant AI" },
      { status: 500 }
    );
  }
}
