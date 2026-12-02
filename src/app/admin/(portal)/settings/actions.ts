"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  businessSettingsSchema,
  type BusinessSettingsFormInput,
} from "@/lib/validations/settings";
import type { BusinessSettings, Signature } from "@/types/database";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);
const MAX_ASSET_BYTES = 5 * 1024 * 1024; // 5MB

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

function validateImageFile(file: unknown): { file?: File; error?: string } {
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Please select an image file to upload" };
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { error: "Only PNG, JPG, WebP, or SVG images are supported" };
  }
  if (file.size > MAX_ASSET_BYTES) {
    return { error: "Image must be 5MB or smaller" };
  }
  return { file };
}

export async function updateBusinessSettingsAction(
  values: BusinessSettingsFormInput
): Promise<{ data?: BusinessSettings; error?: string }> {
  const parsed = businessSettingsSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid settings values" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const payload = {
    id: 1,
    business_name: parsed.data.business_name,
    owner_name: parsed.data.owner_name,
    phone: parsed.data.phone,
    email: parsed.data.email || null,
    address: parsed.data.address,
    ntn: parsed.data.ntn || "",
    strn: parsed.data.strn || "",
    default_gst_percent: parsed.data.default_gst_percent,
    always_allow_discounts: parsed.data.always_allow_discounts,
    default_discount_type: parsed.data.default_discount_type,
    default_note: parsed.data.default_note || "",
    quotation_prefix: parsed.data.quotation_prefix,
    invoice_prefix: parsed.data.invoice_prefix,
    next_quotation_number: parsed.data.next_quotation_number,
    next_invoice_number: parsed.data.next_invoice_number,
  };

  const { data, error } = await supabase
    .from("business_settings")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message || "Failed to save settings" };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/quotations/new");
  revalidatePath("/admin/invoices/new");
  return { data: data as BusinessSettings };
}

export async function uploadBrandAssetAction(
  formData: FormData
): Promise<{ url?: string; error?: string }> {
  const assetType = String(formData.get("assetType") || "");
  if (assetType !== "header" && assetType !== "logo") {
    return { error: "Invalid asset type" };
  }

  const { file, error: fileErr } = validateImageFile(formData.get("file"));
  if (!file) return { error: fileErr };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const storagePath = `branding/${assetType}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from("business-assets")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadErr) {
    return { error: uploadErr.message || "Failed to upload brand image" };
  }

  const { data: pub } = supabase.storage.from("business-assets").getPublicUrl(storagePath);
  const column = assetType === "header" ? "header_image_url" : "logo_url";

  const { error: updateErr } = await supabase
    .from("business_settings")
    .update({ [column]: pub.publicUrl })
    .eq("id", 1);

  if (updateErr) {
    return { error: updateErr.message || "Uploaded image but failed to save URL" };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  return { url: pub.publicUrl };
}

export async function resetHeaderToVectorAction(): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase
    .from("business_settings")
    .update({ header_image_url: null })
    .eq("id", 1);

  if (error) {
    return { error: error.message || "Failed to reset letterhead header" };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  return {};
}

export async function createSignatureAction(
  formData: FormData
): Promise<{ data?: Signature; error?: string }> {
  const label = String(formData.get("label") || "").trim();
  if (label.length < 2 || label.length > 80) {
    return { error: "Signature label must be between 2 and 80 characters" };
  }

  const { file, error: fileErr } = validateImageFile(formData.get("file"));
  if (!file) return { error: fileErr };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "sig";
  const storagePath = `signatures/${slug}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from("business-assets")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return { error: uploadErr.message || "Failed to upload signature image" };
  }

  const { data: pub } = supabase.storage.from("business-assets").getPublicUrl(storagePath);
  const { data, error } = await supabase
    .from("signatures")
    .insert({ label, image_url: pub.publicUrl })
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message || "Failed to save signature record" };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/quotations/new");
  revalidatePath("/admin/invoices/new");
  return { data: data as Signature };
}

export async function replaceSignatureImageAction(
  formData: FormData
): Promise<{ data?: Signature; error?: string }> {
  const signatureId = String(formData.get("signatureId") || "");
  if (!signatureId) return { error: "Signature ID is required" };

  const { file, error: fileErr } = validateImageFile(formData.get("file"));
  if (!file) return { error: fileErr };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const storagePath = `signatures/sig-${signatureId.slice(0, 8)}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from("business-assets")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadErr) {
    return { error: uploadErr.message || "Failed to upload replacement signature" };
  }

  const { data: pub } = supabase.storage.from("business-assets").getPublicUrl(storagePath);
  const { data, error } = await supabase
    .from("signatures")
    .update({ image_url: pub.publicUrl })
    .eq("id", signatureId)
    .select("*")
    .single();

  if (error || !data) {
    return { error: error?.message || "Failed to update signature image" };
  }

  revalidatePath("/admin/settings");
  return { data: data as Signature };
}

export async function deleteSignatureAction(
  signatureId: string
): Promise<{ error?: string }> {
  if (!signatureId) return { error: "Signature ID is required" };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase.from("signatures").delete().eq("id", signatureId);
  if (error) {
    return { error: error.message || "Failed to delete signature" };
  }

  revalidatePath("/admin/settings");
  return {};
}
