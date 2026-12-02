"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { productSchema, type ProductFormInput } from "@/lib/validations/product";
import type { Product } from "@/types/database";

export interface ProductActionResult {
  data?: Product;
  error?: string;
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

async function requireAdminSupabase() {
  const supabase = await createClient();
  if (!supabase) {
    return { supabase: null, error: "Supabase is not configured." };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { supabase: null, error: "You must be signed in as admin." };
  }
  return { supabase, error: null };
}

export async function createProductAction(
  values: ProductFormInput
): Promise<ProductActionResult> {
  const parsed = productSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid product data" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const payload = {
    name: parsed.data.name,
    brand: parsed.data.brand || "",
    category: parsed.data.category,
    packing: parsed.data.packing || "",
    uom: parsed.data.uom,
    price: Math.round(parsed.data.price * 100) / 100,
    image_url: parsed.data.image_url || null,
    in_stock: parsed.data.in_stock,
    show_on_website: parsed.data.show_on_website,
    sort_order: parsed.data.sort_order,
  };

  const { data, error } = await supabase
    .from("products")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    return { error: error.message || "Failed to create product" };
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin");
  revalidatePath("/");
  return { data: data as Product };
}

export async function updateProductAction(
  id: string,
  values: ProductFormInput
): Promise<ProductActionResult> {
  if (!id) return { error: "Product ID is required" };
  const parsed = productSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid product data" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const payload = {
    name: parsed.data.name,
    brand: parsed.data.brand || "",
    category: parsed.data.category,
    packing: parsed.data.packing || "",
    uom: parsed.data.uom,
    price: Math.round(parsed.data.price * 100) / 100,
    image_url: parsed.data.image_url || null,
    in_stock: parsed.data.in_stock,
    show_on_website: parsed.data.show_on_website,
    sort_order: parsed.data.sort_order,
  };

  const { data, error } = await supabase
    .from("products")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return { error: error.message || "Failed to update product" };
  }

  revalidatePath("/admin/products");
  revalidatePath("/");
  return { data: data as Product };
}

export async function toggleProductFieldAction(
  id: string,
  field: "in_stock" | "show_on_website",
  value: boolean
): Promise<{ error?: string }> {
  if (!id) return { error: "Product ID is required" };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase
    .from("products")
    .update({ [field]: value })
    .eq("id", id);

  if (error) {
    return { error: error.message || "Failed to update product status" };
  }

  revalidatePath("/admin/products");
  revalidatePath("/");
  return {};
}

export async function deleteProductAction(id: string): Promise<{ error?: string }> {
  if (!id) return { error: "Product ID is required" };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase.from("products").delete().eq("id", id);

  if (error) {
    return { error: error.message || "Failed to delete product" };
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin");
  revalidatePath("/");
  return {};
}

export async function uploadProductImageAction(
  formData: FormData
): Promise<{ url?: string; error?: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Please select an image file to upload" };
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { error: "Only PNG, JPG, WebP, or SVG images are supported" };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return { error: "Image must be 5MB or smaller" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storagePath = `catalog/${safeName}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return { error: uploadError.message || "Failed to upload product image" };
  }

  const { data } = supabase.storage.from("product-images").getPublicUrl(storagePath);
  return { url: data.publicUrl };
}
