import { notFound } from "next/navigation";
import { DocumentBuilder } from "@/components/admin/documents/document-builder";
import { getBuilderContext, getDocumentFullDetail } from "@/lib/queries/documents";

export const metadata = {
  title: "Edit Quotation",
};

export default async function EditQuotationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ctx, detail] = await Promise.all([
    getBuilderContext("quotation"),
    getDocumentFullDetail(id),
  ]);

  if (!detail || detail.document.type !== "quotation") {
    notFound();
  }

  return (
    <DocumentBuilder
      mode="edit"
      documentType="quotation"
      settings={ctx.settings}
      initialCustomers={ctx.customers}
      products={ctx.products}
      signatures={ctx.signatures}
      defaultRefNumber={detail.document.ref_number}
      existingDocument={detail.document}
      existingItems={detail.items}
    />
  );
}
