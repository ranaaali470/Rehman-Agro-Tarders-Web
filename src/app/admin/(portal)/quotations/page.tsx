import { createClient } from "@/lib/supabase/server";
import {
  DocumentsListClient,
  type DocumentListRow,
} from "@/components/admin/documents/documents-list-client";
import type { DocumentRecord } from "@/types/database";

export const metadata = {
  title: "Quotations",
};

export default async function AdminQuotationsPage() {
  const supabase = await createClient();
  let rows: DocumentListRow[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("documents")
      .select("*")
      .eq("type", "quotation")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    const quotes = (data ?? []) as DocumentRecord[];
    const linkedInvoiceIds = quotes
      .map((q) => q.converted_to_id)
      .filter((id): id is string => Boolean(id));

    const linkedMap = new Map<string, string>();
    if (linkedInvoiceIds.length > 0) {
      const { data: invs } = await supabase
        .from("documents")
        .select("id, ref_number")
        .in("id", linkedInvoiceIds);
      for (const inv of invs ?? []) {
        linkedMap.set(inv.id, inv.ref_number);
      }
    }

    rows = quotes.map((q) => ({
      ...q,
      linked_ref_number: q.converted_to_id ? linkedMap.get(q.converted_to_id) ?? null : null,
    }));
  }

  return <DocumentsListClient documentType="quotation" initialDocuments={rows} />;
}
