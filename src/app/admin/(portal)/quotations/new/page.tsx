import { DocumentBuilder } from "@/components/admin/documents/document-builder";
import { getBuilderContext, getQuoteRequestById } from "@/lib/queries/documents";

export const metadata = {
  title: "New Quotation",
};

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; quoteRequestId?: string }>;
}) {
  const params = await searchParams;
  const [ctx, quoteRequest] = await Promise.all([
    getBuilderContext("quotation"),
    params.quoteRequestId ? getQuoteRequestById(params.quoteRequestId) : Promise.resolve(null),
  ]);

  return (
    <DocumentBuilder
      mode="create"
      documentType="quotation"
      settings={ctx.settings}
      initialCustomers={ctx.customers}
      products={ctx.products}
      signatures={ctx.signatures}
      defaultRefNumber={ctx.nextRefNumber}
      preselectedCustomerId={params.customerId}
      prefillQuoteRequest={quoteRequest}
    />
  );
}
