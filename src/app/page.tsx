import React from "react";
import { getProducts } from "@/lib/data-store";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const products = await getProducts();
  return <HomeClient products={products} />;
}
