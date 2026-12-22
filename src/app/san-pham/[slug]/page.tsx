import React from "react";
import { notFound } from "next/navigation";
import {
  getBranches,
  getProductBySlug,
  getProducts,
  getReviewsByProduct,
} from "@/lib/data-store";
import { computeCompatibleBundles, computeFitScores } from "@/lib/ai/algorithms";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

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

  return (
    <ProductDetailClient
      product={product}
      initialReviews={reviews}
      branches={branches}
      fitScores={fitScores}
      bundles={bundles}
      related={related}
    />
  );
}
