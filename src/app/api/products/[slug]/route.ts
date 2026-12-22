import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  deleteProductRecord,
  getBranches,
  getProductBySlug,
  getProducts,
  getReviewsByProduct,
  updateProductRecord,
} from "@/lib/data-store";
import { computeCompatibleBundles, computeFitScores } from "@/lib/ai/algorithms";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
  }

  const [reviews, branches, allProducts] = await Promise.all([
    getReviewsByProduct(product.id),
    getBranches(),
    getProducts(),
  ]);

  const fitScores = computeFitScores(product);
  const bundles = computeCompatibleBundles(product, allProducts);
  const related = allProducts
    .filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id)
    .slice(0, 5);

  return NextResponse.json(
    {
      product,
      reviews,
      branches,
      fitScores,
      bundles,
      related,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền chỉnh sửa sản phẩm" },
      { status: 403 }
    );
  }

  const { slug } = await context.params;
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu cập nhật JSON không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu cập nhật JSON không hợp lệ" }, { status: 400 });
  }

  const existing = await getProductBySlug(slug);
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy sản phẩm cần chỉnh sửa" }, { status: 404 });
  }

  const basePrice =
    body.basePrice !== undefined && body.basePrice !== "" ? Number(body.basePrice) : existing.basePrice;
  if (!Number.isFinite(basePrice) || basePrice < 10_000 || basePrice > 500_000_000) {
    return NextResponse.json({ error: "Giá bán phải từ 10.000đ đến 500.000.000đ" }, { status: 400 });
  }

  const originalPrice =
    body.originalPrice !== undefined && body.originalPrice !== ""
      ? Number(body.originalPrice)
      : Math.max(existing.originalPrice, basePrice);
  if (!Number.isFinite(originalPrice) || originalPrice < basePrice || originalPrice > 600_000_000) {
    return NextResponse.json(
      { error: "Giá niêm yết phải lớn hơn hoặc bằng Giá bán" },
      { status: 400 }
    );
  }

  const isFlashSale =
    body.isFlashSale !== undefined ? Boolean(body.isFlashSale) : existing.isFlashSale;
  let flashSalePrice: number | null | undefined = undefined;
  if (!isFlashSale) {
    flashSalePrice = null;
  } else if (body.flashSalePrice !== undefined && body.flashSalePrice !== "" && body.flashSalePrice !== null) {
    const rawFlash = Number(body.flashSalePrice);
    if (!Number.isFinite(rawFlash) || rawFlash < 10_000 || rawFlash >= basePrice) {
      return NextResponse.json(
        { error: "Giá Flash Sale phải từ 10.000đ và nhỏ hơn Giá bán thường" },
        { status: 400 }
      );
    }
    flashSalePrice = Math.round(rawFlash);
  }

  let cleanSpecs: Record<string, string> | undefined;
  if (body.specs && typeof body.specs === "object" && !Array.isArray(body.specs)) {
    cleanSpecs = {};
    for (const [k, v] of Object.entries(body.specs as Record<string, unknown>)) {
      if (k.trim() && v !== null && v !== undefined && typeof v !== "object") {
        cleanSpecs[k.trim()] = String(v).trim();
      }
    }
  }

  let cleanBranchStock: Record<string, number> | undefined;
  if (body.branchStock && typeof body.branchStock === "object" && !Array.isArray(body.branchStock)) {
    cleanBranchStock = {};
    for (const [k, v] of Object.entries(body.branchStock as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) {
        cleanBranchStock[k] = Math.min(9999, Math.round(n));
      }
    }
  }

  const rawStock =
    body.stockTotal !== undefined && body.stockTotal !== "" ? Number(body.stockTotal) : undefined;
  if (rawStock !== undefined && (!Number.isFinite(rawStock) || rawStock < 0 || rawStock > 9999)) {
    return NextResponse.json({ error: "Số lượng tồn kho không hợp lệ (0–9999)" }, { status: 400 });
  }

  const updated = await updateProductRecord(existing.id, {
    name: typeof body.name === "string" ? body.name.trim() : undefined,
    basePrice: Math.round(basePrice),
    originalPrice: Math.round(originalPrice),
    isFlashSale,
    flashSalePrice,
    stockTotal: rawStock !== undefined ? Math.round(rawStock) : undefined,
    branchStock: cleanBranchStock,
    shortDescription:
      typeof body.shortDescription === "string" ? body.shortDescription.trim() : undefined,
    description: typeof body.description === "string" ? body.description.trim() : undefined,
    highlights: Array.isArray(body.highlights)
      ? body.highlights.map((x) => String(x ?? "").trim()).filter(Boolean)
      : undefined,
    needTags: Array.isArray(body.needTags)
      ? body.needTags.map((x) => String(x ?? "").trim()).filter(Boolean)
      : undefined,
    specs: cleanSpecs,
  });

  if (!updated) {
    return NextResponse.json({ error: "Không thể cập nhật sản phẩm" }, { status: 404 });
  }
  revalidatePath("/", "layout");
  revalidatePath(`/san-pham/${updated.slug}`);
  return NextResponse.json({ ok: true, product: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền xóa sản phẩm" }, { status: 403 });
  }
  const { slug } = await context.params;
  const target = await getProductBySlug(slug);
  if (!target) {
    return NextResponse.json({ ok: false, error: "Không tìm thấy sản phẩm để xóa" }, { status: 404 });
  }
  try {
    const removed = await deleteProductRecord(target.id);
    if (!removed) {
      return NextResponse.json({ ok: false, error: "Không thể xóa sản phẩm" }, { status: 404 });
    }
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, id: target.id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Không thể xóa sản phẩm";
    const isFk = msg.includes("ORDER_REFERENCE") || msg.includes("P2003");
    return NextResponse.json(
      {
        ok: false,
        error: isFk
          ? "Sản phẩm này đã phát sinh đơn hàng lịch sử nên không thể xóa trực tiếp"
          : msg,
      },
      { status: isFk ? 409 : 500 }
    );
  }
}
