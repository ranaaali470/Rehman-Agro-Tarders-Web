import { createClient } from "@/lib/supabase/server";
import { ProductsClient } from "@/components/admin/products/products-client";
import type { Product } from "@/types/database";

export const metadata = {
  title: "Products",
};

export default async function AdminProductsPage() {
  const supabase = await createClient();
  let products: Product[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("products")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    products = (data ?? []) as Product[];
  }

  return <ProductsClient initialProducts={products} />;
}
