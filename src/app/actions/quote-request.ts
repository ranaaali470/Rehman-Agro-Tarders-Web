"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  quoteRequestSchema,
  type QuoteRequestFormInput,
} from "@/lib/validations/quote-request";

export async function submitQuoteRequestAction(
  values: QuoteRequestFormInput
): Promise<{ success?: boolean; error?: string }> {
  const parsed = quoteRequestSchema.safeParse(values);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check your form entries" };
  }

  const supabase = await createClient();
  if (!supabase) {
    return {
      error: "Quote request service is temporarily unavailable. Please contact us on WhatsApp or call 0300-2324203.",
    };
  }

  const { error } = await supabase.from("quote_requests").insert({
    name: parsed.data.name,
    phone: parsed.data.phone,
    company: parsed.data.company || null,
    message: parsed.data.message || "",
    requested_products: parsed.data.requested_products,
    status: "new",
  });

  if (error) {
    return {
      error:
        "Could not submit your quote request right now. Please try again or reach us directly on WhatsApp.",
    };
  }

  revalidatePath("/admin");
  return { success: true };
}
