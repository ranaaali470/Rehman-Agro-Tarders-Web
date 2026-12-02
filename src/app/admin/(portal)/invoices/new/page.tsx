import { DocumentBuilder } from "@/components/admin/documents/document-builder";
import { getBuilderContext } from "@/lib/queries/documents";

export const metadata = {
  title: "New Invoice",
};

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getBuilderContext("invoice");

  return (
    <DocumentBuilder
      mode="create"
      documentType="invoice"
      settings={ctx.settings}
      initialCustomers={ctx.customers}
      products={ctx.products}
      signatures={ctx.signatures}
      defaultRefNumber={ctx.nextRefNumber}
      preselectedCustomerId={params.customerId}
    />
  );
}
