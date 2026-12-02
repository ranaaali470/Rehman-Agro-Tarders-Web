"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { QuoteRequestStatus } from "@/types/database";

async function requireAdminSupabase() {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, error: "Supabase is not configured." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase: null, error: "Unauthorized" };
  return { supabase, error: null };
}

export async function updateQuoteRequestStatusAction(
  id: string,
  status: QuoteRequestStatus
): Promise<{ error?: string }> {
  if (!id) return { error: "Quote request ID is required" };
  const { supabase, error: authErr } = await requireAdminSupabase();
  if (!supabase) return { error: authErr ?? "Unauthorized" };

  const { error } = await supabase
    .from("quote_requests")
    .update({ status })
    .eq("id", id);

  if (error) return { error: error.message || "Failed to update quote request" };
  revalidatePath("/admin");
  return {};
}

export async function deleteQuoteRequestAction(id: string): Promise<{ error?: string }> {
  if (!id) return { error: "Quote request ID is required" };
  const { supabase, error: authErr } = await requireAdminSupabase();
  if (!supabase) return { error: authErr ?? "Unauthorized" };

  const { error } = await supabase.from("quote_requests").delete().eq("id", id);
  if (error) return { error: error.message || "Failed to delete quote request" };
  revalidatePath("/admin");
  return {};
}
