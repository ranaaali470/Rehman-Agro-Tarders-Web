"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { calculateDocumentTotals } from "@/lib/calculations";
import {
  paymentSchema,
  saveDocumentSchema,
  type PaymentFormInput,
  type SaveDocumentInput,
} from "@/lib/validations/document";
import type {
  BusinessSettings,
  DocumentItemRecord,
  DocumentRecord,
  DocumentStatus,
  Payment,
  Signature,
} from "@/types/database";
import { DEFAULT_SETTINGS } from "@/lib/queries/documents";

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

export interface SaveDocumentResult {
  data?: DocumentRecord;
  error?: string;
}

export async function saveDocumentAction(
  input: SaveDocumentInput
): Promise<SaveDocumentResult> {
  const parsed = saveDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid document data" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const data = parsed.data;

  // Validate status matches document type
  const validQuotationStatuses = new Set(["draft", "sent", "accepted", "converted"]);
  const validInvoiceStatuses = new Set(["unpaid", "partial", "paid"]);
  let status: DocumentStatus = data.status;
  if (data.type === "quotation" && !validQuotationStatuses.has(status)) {
    status = "draft";
  } else if (data.type === "invoice" && !validInvoiceStatuses.has(status)) {
    status = "unpaid";
  }

  // Always recalculate totals server-side using the single shared pure function
  const totals = calculateDocumentTotals({
    items: data.items,
    overall_discount_type: data.overall_discount_type,
    overall_discount_value: data.overall_discount_value,
    other_tax_percent: data.other_tax_percent,
    other_charges: data.other_charges,
  });

  const docPayload = {
    type: data.type,
    ref_number: data.ref_number,
    title: data.title,
    status,
    customer_id: data.customer_id || null,
    customer_name: data.customer_name,
    customer_address: data.customer_address || "",
    customer_ntn: data.customer_ntn || "",
    customer_strn: data.customer_strn || "",
    customer_phone: data.customer_phone || "",
    date: data.date,
    other_tax_percent: data.other_tax_percent,
    other_charges: totals.other_charges,
    overall_discount_type: data.overall_discount_type,
    overall_discount_value: data.overall_discount_value,
    note: data.note || "",
    signature_id: data.signature_id || null,
    sub_total: totals.sub_total,
    discount_total: totals.discount_total,
    gst_total: totals.gst_total,
    other_tax_amount: totals.other_tax_amount,
    grand_total: totals.grand_total,
  };

  let savedDoc: DocumentRecord;

  if (data.id) {
    const { data: updated, error: updateErr } = await supabase
      .from("documents")
      .update(docPayload)
      .eq("id", data.id)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return { error: updateErr?.message || "Failed to update document" };
    }
    savedDoc = updated as DocumentRecord;

    // Replace document line items in order
    const { error: delErr } = await supabase
      .from("document_items")
      .delete()
      .eq("document_id", savedDoc.id);

    if (delErr) {
      return { error: delErr.message || "Failed to update document items" };
    }
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from("documents")
      .insert(docPayload)
      .select("*")
      .single();

    if (insertErr || !inserted) {
      if (insertErr?.code === "23505") {
        return {
          error: `Reference number "${data.ref_number}" is already in use. Please choose a unique reference number.`,
        };
      }
      return { error: insertErr?.message || "Failed to save document" };
    }
    savedDoc = inserted as DocumentRecord;

    // Advance the counter in business_settings if the ref matches current prefix + counter
    const { data: settings } = await supabase
      .from("business_settings")
      .select(
        "quotation_prefix, invoice_prefix, next_quotation_number, next_invoice_number"
      )
      .eq("id", 1)
      .maybeSingle();

    if (settings) {
      if (data.type === "quotation") {
        const expected = `${settings.quotation_prefix}${String(
          settings.next_quotation_number
        ).padStart(3, "0")}`;
        if (data.ref_number === expected) {
          await supabase
            .from("business_settings")
            .update({ next_quotation_number: settings.next_quotation_number + 1 })
            .eq("id", 1);
        }
      } else {
        const expected = `${settings.invoice_prefix}${String(
          settings.next_invoice_number
        ).padStart(3, "0")}`;
        if (data.ref_number === expected) {
          await supabase
            .from("business_settings")
            .update({ next_invoice_number: settings.next_invoice_number + 1 })
            .eq("id", 1);
        }
      }
    }

    // If created from a public quote request, mark that quote request as 'quoted'
    if (data.quote_request_id) {
      await supabase
        .from("quote_requests")
        .update({ status: "quoted" })
        .eq("id", data.quote_request_id);
    }
  }

  // Insert ordered line items
  const itemsPayload = data.items.map((item, idx) => ({
    document_id: savedDoc.id,
    position: idx,
    product_id: item.product_id || null,
    name: item.name,
    uom: item.uom || "Bag",
    qty: item.qty,
    price: item.price,
    discount_type: item.discount_type,
    discount_value: item.discount_value,
    gst_percent: item.gst_percent,
  }));

  const { error: itemsErr } = await supabase.from("document_items").insert(itemsPayload);
  if (itemsErr) {
    return { error: itemsErr.message || "Document saved, but failed saving line items" };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/quotations/${savedDoc.id}`);
  revalidatePath(`/admin/invoices/${savedDoc.id}`);
  if (savedDoc.customer_id) {
    revalidatePath(`/admin/customers/${savedDoc.customer_id}`);
  }

  return { data: savedDoc };
}

export async function duplicateDocumentAction(
  documentId: string
): Promise<SaveDocumentResult> {
  if (!documentId) return { error: "Document ID is required" };
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const [docRes, itemsRes] = await Promise.all([
    supabase.from("documents").select("*").eq("id", documentId).single(),
    supabase
      .from("document_items")
      .select("*")
      .eq("document_id", documentId)
      .order("position", { ascending: true }),
  ]);

  if (docRes.error || !docRes.data) {
    return { error: docRes.error?.message || "Document not found" };
  }

  const orig = docRes.data as DocumentRecord;

  // Allocate next ref atomically via DB RPC
  const { data: newRef, error: refErr } = await supabase.rpc("allocate_document_ref", {
    p_type: orig.type,
  });

  if (refErr || !newRef) {
    return { error: refErr?.message || "Failed to allocate new reference number" };
  }

  const today = new Date().toISOString().slice(0, 10);

  const { data: clone, error: insertErr } = await supabase
    .from("documents")
    .insert({
      type: orig.type,
      ref_number: String(newRef),
      title: orig.title,
      status: orig.type === "quotation" ? "draft" : "unpaid",
      customer_id: orig.customer_id,
      customer_name: orig.customer_name,
      customer_address: orig.customer_address,
      customer_ntn: orig.customer_ntn,
      customer_strn: orig.customer_strn,
      customer_phone: orig.customer_phone,
      date: today,
      other_tax_percent: orig.other_tax_percent,
      other_charges: orig.other_charges,
      overall_discount_type: orig.overall_discount_type,
      overall_discount_value: orig.overall_discount_value,
      note: orig.note,
      signature_id: orig.signature_id,
      sub_total: orig.sub_total,
      discount_total: orig.discount_total,
      gst_total: orig.gst_total,
      other_tax_amount: orig.other_tax_amount,
      grand_total: orig.grand_total,
    })
    .select("*")
    .single();

  if (insertErr || !clone) {
    return { error: insertErr?.message || "Failed to duplicate document" };
  }

  const items = itemsRes.data ?? [];
  if (items.length > 0) {
    await supabase.from("document_items").insert(
      items.map((item, idx) => ({
        document_id: clone.id,
        position: idx,
        product_id: item.product_id,
        name: item.name,
        uom: item.uom,
        qty: item.qty,
        price: item.price,
        discount_type: item.discount_type,
        discount_value: item.discount_value,
        gst_percent: item.gst_percent,
      }))
    );
  }

  revalidatePath("/admin");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  return { data: clone as DocumentRecord };
}

/**
 * Converts a quotation to an invoice atomically inside a single PostgreSQL transaction.
 */
export async function convertQuotationToInvoiceAction(
  quotationId: string
): Promise<{ invoiceId?: string; error?: string }> {
  if (!quotationId) return { error: "Quotation ID is required" };
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("convert_quotation_to_invoice", {
    p_quotation_id: quotationId,
  });

  if (error || !data) {
    return { error: error?.message || "Failed to convert quotation to invoice" };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/quotations");
  revalidatePath(`/admin/quotations/${quotationId}`);
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/invoices/${String(data)}`);

  return { invoiceId: String(data) };
}

export async function updateDocumentStatusAction(
  documentId: string,
  status: DocumentStatus
): Promise<{ error?: string }> {
  if (!documentId) return { error: "Document ID is required" };
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase
    .from("documents")
    .update({ status })
    .eq("id", documentId);

  if (error) {
    return { error: error.message || "Failed to update document status" };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/quotations/${documentId}`);
  revalidatePath(`/admin/invoices/${documentId}`);
  return {};
}

export async function deleteDocumentAction(
  documentId: string
): Promise<{ error?: string }> {
  if (!documentId) return { error: "Document ID is required" };
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase.from("documents").delete().eq("id", documentId);
  if (error) {
    return { error: error.message || "Failed to delete document" };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/invoices");
  return {};
}

export async function addPaymentAction(
  input: PaymentFormInput
): Promise<{ data?: Payment; newStatus?: DocumentStatus; error?: string }> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid payment details" };
  }

  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { data: invoice, error: invErr } = await supabase
    .from("documents")
    .select("id, grand_total, type")
    .eq("id", parsed.data.invoice_id)
    .eq("type", "invoice")
    .single();

  if (invErr || !invoice) {
    return { error: "Invoice not found" };
  }

  const { data: payment, error: payErr } = await supabase
    .from("payments")
    .insert({
      invoice_id: parsed.data.invoice_id,
      amount: Math.round(parsed.data.amount * 100) / 100,
      date: parsed.data.date,
      note: parsed.data.note || "",
    })
    .select("*")
    .single();

  if (payErr || !payment) {
    return { error: payErr?.message || "Failed to record payment" };
  }

  // Recompute invoice payment status automatically
  const { data: allPayments } = await supabase
    .from("payments")
    .select("amount")
    .eq("invoice_id", parsed.data.invoice_id);

  const totalPaid = (allPayments ?? []).reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
  const grandTotal = Number(invoice.grand_total ?? 0);
  const newStatus: DocumentStatus =
    totalPaid >= grandTotal && grandTotal > 0
      ? "paid"
      : totalPaid > 0
      ? "partial"
      : "unpaid";

  await supabase
    .from("documents")
    .update({ status: newStatus })
    .eq("id", parsed.data.invoice_id);

  revalidatePath("/admin");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/invoices/${parsed.data.invoice_id}`);

  return { data: payment as Payment, newStatus };
}

export async function deletePaymentAction(
  paymentId: string,
  invoiceId: string
): Promise<{ newStatus?: DocumentStatus; error?: string }> {
  if (!paymentId || !invoiceId) return { error: "Invalid payment reference" };
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const { error } = await supabase.from("payments").delete().eq("id", paymentId);
  if (error) {
    return { error: error.message || "Failed to delete payment" };
  }

  const [invRes, paysRes] = await Promise.all([
    supabase.from("documents").select("grand_total").eq("id", invoiceId).single(),
    supabase.from("payments").select("amount").eq("invoice_id", invoiceId),
  ]);

  const totalPaid = (paysRes.data ?? []).reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
  const grandTotal = Number(invRes.data?.grand_total ?? 0);
  const newStatus: DocumentStatus =
    totalPaid >= grandTotal && grandTotal > 0
      ? "paid"
      : totalPaid > 0
      ? "partial"
      : "unpaid";

  await supabase.from("documents").update({ status: newStatus }).eq("id", invoiceId);

  revalidatePath("/admin");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/invoices/${invoiceId}`);

  return { newStatus };
}

export async function getDocumentForExportAction(documentId: string): Promise<{
  data?: {
    document: DocumentRecord;
    items: DocumentItemRecord[];
    settings: BusinessSettings;
    signature: Signature | null;
  };
  error?: string;
}> {
  if (!documentId) return { error: "Document ID is required" };
  const { supabase, error: authError } = await requireAdminSupabase();
  if (!supabase) return { error: authError ?? "Unauthorized" };

  const [docRes, itemsRes, settingsRes] = await Promise.all([
    supabase.from("documents").select("*").eq("id", documentId).single(),
    supabase
      .from("document_items")
      .select("*")
      .eq("document_id", documentId)
      .order("position", { ascending: true }),
    supabase.from("business_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  if (docRes.error || !docRes.data) {
    return { error: docRes.error?.message || "Document not found" };
  }

  const document = docRes.data as DocumentRecord;
  let signature: Signature | null = null;
  if (document.signature_id) {
    const { data: sigData } = await supabase
      .from("signatures")
      .select("*")
      .eq("id", document.signature_id)
      .maybeSingle();
    signature = (sigData as Signature) || null;
  }

  return {
    data: {
      document,
      items: (itemsRes.data ?? []) as DocumentItemRecord[],
      settings: (settingsRes.data as BusinessSettings) || DEFAULT_SETTINGS,
      signature,
    },
  };
}
