import { notFound } from "next/navigation";
import { DocumentDetailClient } from "@/components/admin/documents/document-detail-client";
import { getDocumentFullDetail } from "@/lib/queries/documents";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getDocumentFullDetail(id);
  return {
    title: detail ? `${detail.document.ref_number} — Quotation` : "Quotation Detail",
  };
}

export default async function QuotationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getDocumentFullDetail(id);
  if (!detail || detail.document.type !== "quotation") {
    notFound();
  }

  return (
    <DocumentDetailClient
      document={detail.document}
      items={detail.items}
      settings={detail.settings}
      signature={detail.signature}
      linkedDocument={detail.linkedDocument}
      initialPayments={detail.payments}
    />
  );
}
