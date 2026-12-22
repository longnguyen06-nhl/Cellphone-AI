import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addReviewRecord,
  deleteReviewRecord,
  getOrders,
  getProductBySlug,
  getReviewsByProduct,
  markReviewCskhHandled,
} from "@/lib/data-store";
import { analyzeSingleReviewHeuristic } from "@/lib/ai/algorithms";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu đánh giá không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu đánh giá không hợp lệ" }, { status: 400 });
  }

  try {
    const user = await getCurrentUser();
    const productId = String(body.productId || "").trim();
    if (!productId) {
      return NextResponse.json({ error: "Thiếu mã sản phẩm cần đánh giá" }, { status: 400 });
    }

    const product = await getProductBySlug(productId);
    if (!product) {
      return NextResponse.json({ error: "Sản phẩm không tồn tại" }, { status: 404 });
    }

    const rawRating = Number(body.rating);
    if (!Number.isInteger(rawRating) || rawRating < 1 || rawRating > 5) {
      return NextResponse.json({ error: "Số sao đánh giá phải là số nguyên từ 1 đến 5" }, { status: 400 });
    }

    const authorName =
      String(body.authorName || "").trim().slice(0, 60) ||
      user?.name.split("(")[0].trim() ||
      "Khách hàng CellphoneS";
    const comment = String(body.comment || "").trim();

    if (comment.length < 5) {
      return NextResponse.json(
        { error: "Nội dung đánh giá quá ngắn (tối thiểu 5 ký tự) — vui lòng chia sẻ trải nghiệm thực tế!" },
        { status: 400 }
      );
    }
    if (comment.length > 1500) {
      return NextResponse.json({ error: "Nội dung đánh giá tối đa 1.500 ký tự" }, { status: 400 });
    }

    // Chống gửi lặp y hệt cùng tác giả trong 10 phút gần nhất
    const existing = await getReviewsByProduct(product.id);
    const tenMinMs = 10 * 60 * 1000;
    if (
      existing.some(
        (r) =>
          r.authorName.toLowerCase() === authorName.toLowerCase() &&
          r.comment.trim().toLowerCase() === comment.toLowerCase() &&
          Date.now() - Date.parse(r.createdAt) < tenMinMs
      )
    ) {
      return NextResponse.json({ error: "Đánh giá này đã được gửi trước đó" }, { status: 409 });
    }

    const aiCheck = analyzeSingleReviewHeuristic(comment, rawRating);

    // Gắn huy hiệu "Đã mua hàng" dựa trên lịch sử đơn thực tế của khách
    let isVerifiedPurchase = false;
    if (user) {
      const userOrders = await getOrders({ userId: user.id });
      isVerifiedPurchase = userOrders.some(
        (o) =>
          o.orderStatus !== "CANCELLED" &&
          o.items.some((it) => it.productId === product.id)
      );
    }

    const created = await addReviewRecord({
      productId: product.id,
      userId: user?.id,
      authorName,
      rating: rawRating,
      comment,
      isVerifiedPurchase,
      aiSentiment: aiCheck.sentiment,
      aiSpamScore: aiCheck.spamScore,
      aiFlagged: aiCheck.flagged,
      aiFlagReason: aiCheck.flagReason,
      aspectScores: aiCheck.aspectScores,
    });

    return NextResponse.json({ ok: true, review: created, aiCheck }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi gửi đánh giá" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền gỡ đánh giá" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = (searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Thiếu mã đánh giá cần gỡ" }, { status: 400 });
    }
    const ok = await deleteReviewRecord(id);
    if (!ok) {
      return NextResponse.json({ error: "Không tìm thấy đánh giá để gỡ" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi gỡ đánh giá" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền cập nhật trạng thái CSKH" },
      { status: 403 }
    );
  }
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
    }
    const id = String((parsed as Record<string, unknown>).id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Thiếu mã đánh giá cần chuyển CSKH" }, { status: 400 });
    }
    markReviewCskhHandled(id);
    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }
}
