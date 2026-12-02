"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { customerSchema, type CustomerFormValues } from "@/lib/validations/customer";
import type { Customer } from "@/types/database";

export interface CustomerActionResult {
  data?: Customer;
  error?: string;
}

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

export async function createCustomerAction(
  values: CustomerFormValues
): Promise<CustomerActionResult> {
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid customer data" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const payload = {
    company_name: parsed.data.company_name,
    manager_name: parsed.data.manager_name || null,
    phone: parsed.data.phone || "",
    address: parsed.data.address || "",
    ntn: parsed.data.ntn || "",
    strn: parsed.data.strn || "",
    email: parsed.data.email || null,
    notes: parsed.data.notes || "",
  };

  const { data, error } = await supabase
    .from("customers")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    return { error: error.message || "Failed to create customer" };
  }

  revalidatePath("/admin/customers");
  revalidatePath("/admin");
  return { data: data as Customer };
}

export async function updateCustomerAction(
  id: string,
  values: CustomerFormValues
): Promise<CustomerActionResult> {
  if (!id) return { error: "Customer ID is required" };
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid customer data" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const payload = {
    company_name: parsed.data.company_name,
    manager_name: parsed.data.manager_name || null,
    phone: parsed.data.phone || "",
    address: parsed.data.address || "",
    ntn: parsed.data.ntn || "",
    strn: parsed.data.strn || "",
    email: parsed.data.email || null,
    notes: parsed.data.notes || "",
  };

  const { data, error } = await supabase
    .from("customers")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return { error: error.message || "Failed to update customer" };
  }

  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
  return { data: data as Customer };
}

export async function deleteCustomerAction(id: string): Promise<{ error?: string }> {
  if (!id) return { error: "Customer ID is required" };

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase.from("customers").delete().eq("id", id);

  if (error) {
    return { error: error.message || "Failed to delete customer" };
  }

  revalidatePath("/admin/customers");
  revalidatePath("/admin");
  return {};
}
