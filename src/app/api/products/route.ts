import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  createProductRecord,
  getBranches,
  getBrands,
  getCategories,
  getProducts,
} from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || undefined;
  const brand = searchParams.get("brand") || undefined;
  const need = searchParams.get("need") || undefined;
  const q = searchParams.get("q") || undefined;
  const rawMin = searchParams.get("minPrice");
  const rawMax = searchParams.get("maxPrice");
  const minPrice =
    rawMin !== null && rawMin.trim() !== "" && Number.isFinite(Number(rawMin)) && Number(rawMin) >= 0
      ? Number(rawMin)
      : undefined;
  const maxPrice =
    rawMax !== null && rawMax.trim() !== "" && Number.isFinite(Number(rawMax)) && Number(rawMax) >= 0
      ? Number(rawMax)
      : undefined;
  const flashSaleOnly = searchParams.get("flashSale") === "true";
  const sort = (searchParams.get("sort") as "popular" | "price-asc" | "price-desc" | "rating") || undefined;

  const [products, categories, brands, branches] = await Promise.all([
    getProducts({ category, brand, need, q, minPrice, maxPrice, flashSaleOnly, sort }),
    getCategories(),
    getBrands(),
    getBranches(),
  ]);

  return NextResponse.json(
    { products, categories, brands, branches },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền thêm sản phẩm" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Dữ liệu sản phẩm JSON không hợp lệ" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu sản phẩm JSON không hợp lệ" }, { status: 400 });
  }

  try {
    const name = String(body.name || "").trim();
    const basePrice = Number(body.basePrice);
    if (name.length < 3 || !Number.isFinite(basePrice) || basePrice < 10_000 || basePrice > 500_000_000) {
      return NextResponse.json(
        { error: "Tên sản phẩm tối thiểu 3 ký tự và giá bán phải từ 10.000đ đến 500.000.000đ" },
        { status: 400 }
      );
    }

    const [brands, categories] = await Promise.all([getBrands(), getCategories()]);
    const brandSlug = String(body.brandSlug || "apple").trim().toLowerCase();
    const categorySlug = String(body.categorySlug || "dien-thoai").trim().toLowerCase();
    if (!brands.some((b) => b.slug === brandSlug)) {
      return NextResponse.json({ error: `Thương hiệu "${brandSlug}" không hợp lệ` }, { status: 400 });
    }
    if (!categories.some((c) => c.slug === categorySlug)) {
      return NextResponse.json({ error: `Danh mục "${categorySlug}" không hợp lệ` }, { status: 400 });
    }

    let originalPrice = Math.round(basePrice);
    if (body.originalPrice !== undefined && body.originalPrice !== null && body.originalPrice !== "") {
      const rawOrig = Number(body.originalPrice);
      if (!Number.isFinite(rawOrig) || rawOrig < basePrice || rawOrig > 600_000_000) {
        return NextResponse.json(
          { error: "Giá niêm yết phải lớn hơn hoặc bằng Giá bán" },
          { status: 400 }
        );
      }
      originalPrice = Math.round(rawOrig);
    }

    const rawStock =
      body.stockTotal !== undefined && body.stockTotal !== null && body.stockTotal !== ""
        ? Number(body.stockTotal)
        : 20;
    const stockTotal = Number.isFinite(rawStock) && rawStock >= 0 ? Math.min(9999, Math.round(rawStock)) : 20;

    // Ép kiểu chặt specs -> Record<string, string> để không bao giờ crash computeFitScores / PDP!
    const cleanSpecs: Record<string, string> = {};
    if (body.specs && typeof body.specs === "object" && !Array.isArray(body.specs)) {
      for (const [k, v] of Object.entries(body.specs as Record<string, unknown>)) {
        if (k.trim() && v !== null && v !== undefined && typeof v !== "object") {
          cleanSpecs[k.trim()] = String(v).trim();
        }
      }
    }

    const highlights = Array.isArray(body.highlights)
      ? body.highlights.map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, 6)
      : [];
    const needTags = Array.isArray(body.needTags)
      ? body.needTags.map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, 6)
      : [];

    const isFlashSale = Boolean(body.isFlashSale);
    const rawFlash = Number(body.flashSalePrice);
    const flashSalePrice =
      isFlashSale && Number.isFinite(rawFlash) && rawFlash >= 10_000 && rawFlash <= basePrice
        ? Math.round(rawFlash)
        : undefined;

    const created = await createProductRecord({
      name,
      brandSlug,
      categorySlug,
      shortDescription: String(body.shortDescription || name).trim(),
      description: String(body.description || body.shortDescription || name).trim(),
      basePrice: Math.round(basePrice),
      originalPrice,
      thumbnail: body.thumbnail ? String(body.thumbnail).trim() : undefined,
      specs: cleanSpecs,
      highlights,
      needTags,
      storage: body.storage ? String(body.storage).trim() : "256GB",
      colorName: body.colorName ? String(body.colorName).trim() : "Đen Titan",
      stockTotal,
      isFlashSale: Boolean(flashSalePrice),
      flashSalePrice,
    });
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, product: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tạo sản phẩm" },
      { status: 500 }
    );
  }
}
