import { createClient } from "@/lib/supabase/server";
import {
  DocumentsListClient,
  type DocumentListRow,
} from "@/components/admin/documents/documents-list-client";
import type { DocumentRecord } from "@/types/database";

export const metadata = {
  title: "Invoices",
};

export default async function AdminInvoicesPage() {
  const supabase = await createClient();
  let rows: DocumentListRow[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("documents")
      .select("*")
      .eq("type", "invoice")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    rows = (data ?? []) as DocumentRecord[];
  }

  return <DocumentsListClient documentType="invoice" initialDocuments={rows} />;
}
