import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CustomerProfileClient } from "@/components/admin/customers/customer-profile-client";
import type { Customer, DocumentRecord } from "@/types/database";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) return { title: "Customer Profile" };

  const { data } = await supabase
    .from("customers")
    .select("company_name")
    .eq("id", id)
    .maybeSingle();

  return {
    title: data?.company_name ? `${data.company_name} — Customer` : "Customer Profile",
  };
}

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) notFound();

  const [customerRes, docsRes] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("documents")
      .select("*")
      .eq("customer_id", id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (!customerRes.data) {
    notFound();
  }

  const allDocs = (docsRes.data ?? []) as DocumentRecord[];
  const quotations = allDocs.filter((d) => d.type === "quotation");
  const invoices = allDocs.filter((d) => d.type === "invoice");

  return (
    <CustomerProfileClient
      initialCustomer={customerRes.data as Customer}
      quotations={quotations}
      invoices={invoices}
    />
  );
}
