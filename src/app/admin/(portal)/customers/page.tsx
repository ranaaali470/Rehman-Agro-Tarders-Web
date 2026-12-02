import { createClient } from "@/lib/supabase/server";
import {
  CustomersClient,
  type CustomerWithCounts,
} from "@/components/admin/customers/customers-client";
import type { Customer } from "@/types/database";

export const metadata = {
  title: "Customers",
};

export default async function AdminCustomersPage() {
  const supabase = await createClient();
  let customersWithCounts: CustomerWithCounts[] = [];

  if (supabase) {
    const [customersRes, docsRes] = await Promise.all([
      supabase.from("customers").select("*").order("company_name", { ascending: true }),
      supabase.from("documents").select("customer_id, type").not("customer_id", "is", null),
    ]);

    const countsMap = new Map<string, { q: number; i: number }>();
    for (const doc of docsRes.data ?? []) {
      if (!doc.customer_id) continue;
      const entry = countsMap.get(doc.customer_id) ?? { q: 0, i: 0 };
      if (doc.type === "quotation") entry.q += 1;
      else if (doc.type === "invoice") entry.i += 1;
      countsMap.set(doc.customer_id, entry);
    }

    customersWithCounts = ((customersRes.data ?? []) as Customer[]).map((c) => {
      const counts = countsMap.get(c.id) ?? { q: 0, i: 0 };
      return {
        ...c,
        quotation_count: counts.q,
        invoice_count: counts.i,
      };
    });
  }

  return <CustomersClient initialCustomers={customersWithCounts} />;
}
