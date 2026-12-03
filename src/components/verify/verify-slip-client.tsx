"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Download,
  Loader2,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { A4DocumentPreview } from "@/components/admin/documents/a4-preview";
import { downloadDocumentPdf, printDocument } from "@/lib/document-export";
import { formatDateDisplay, formatPKR } from "@/lib/utils";
import type { PublicVerifiedDocument } from "@/lib/queries/documents";

interface VerifySlipClientProps {
  data: PublicVerifiedDocument;
}

function getStatusVariant(status: string) {
  switch (status) {
    case "paid":
    case "accepted":
      return "success" as const;
    case "converted":
      return "primary" as const;
    case "sent":
      return "primary-soft" as const;
    case "partial":
      return "warning" as const;
    case "unpaid":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

export function VerifySlipClient({ data }: VerifySlipClientProps) {
  const { document: doc, items, settings, signature } = data;
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const previewItems = items.map((item) => ({
    name: item.name,
    uom: item.uom,
    qty: Number(item.qty),
    price: Number(item.price),
    discount_type: item.discount_type,
    discount_value: Number(item.discount_value),
    gst_percent: Number(item.gst_percent),
  }));

  const docTypeLabel = doc.type === "invoice" ? "Official Invoice" : "Official Quotation";

  const handleDownload = async () => {
    if (!previewRef.current) return;
    setIsDownloading(true);
    try {
      const filename = await downloadDocumentPdf(previewRef.current, doc.title, doc.ref_number);
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error("Failed to download PDF");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top Verification Status Bar (hidden when printing) */}
      <header className="no-print sticky top-0 z-30 bg-[#0F2C3F] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-accent text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold tracking-tight truncate">
                  Verified Authentic Slip
                </p>
                <BadgeCheck className="w-4 h-4 text-[#86EFAC] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {settings.business_name} • {docTypeLabel} • {doc.ref_number}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDownload}
              disabled={isDownloading}
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Download PDF</span>
            </Button>
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={printDocument}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </Button>
            <Button asChild variant="outline" size="sm" className="bg-white/10 border-white/20 text-white hover:bg-white/20">
              <Link href="/">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Storefront</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 flex flex-col gap-4">
        {/* Compact Authenticity Summary Card (hidden when printing) */}
        <section className="no-print bg-surface rounded-lg border border-outline-variant px-4 py-3.5 shadow-[var(--shadow-card)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
            <div>
              <span className="text-text-secondary">Document: </span>
              <span className="font-semibold text-on-surface tabular-nums">{doc.ref_number}</span>
            </div>
            <div>
              <span className="text-text-secondary">Issued To: </span>
              <span className="font-semibold text-on-surface">{doc.customer_name}</span>
            </div>
            <div>
              <span className="text-text-secondary">Date: </span>
              <span className="font-semibold text-on-surface tabular-nums">
                {formatDateDisplay(doc.date)}
              </span>
            </div>
            <div>
              <span className="text-text-secondary">Grand Total: </span>
              <span className="font-bold text-primary tabular-nums">
                {formatPKR(doc.grand_total)}
              </span>
            </div>
          </div>
          <Badge variant={getStatusVariant(doc.status)}>
            {doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
          </Badge>
        </section>

        {/* Exact A4 Document Sheet */}
        <div className="overflow-x-auto pb-4">
          <div className="min-w-[740px] max-w-[820px] mx-auto bg-white rounded-md border border-outline-variant shadow-md print:border-0 print:shadow-none print:min-w-0 print:max-w-none">
            <A4DocumentPreview
              ref={previewRef}
              documentId={doc.id}
              title={doc.title}
              refNumber={doc.ref_number}
              date={doc.date}
              customerName={doc.customer_name}
              customerAddress={doc.customer_address}
              customerNtn={doc.customer_ntn}
              customerStrn={doc.customer_strn}
              items={previewItems}
              overallDiscountType={doc.overall_discount_type}
              overallDiscountValue={Number(doc.overall_discount_value)}
              otherTaxPercent={Number(doc.other_tax_percent)}
              otherCharges={Number(doc.other_charges)}
              note={doc.note}
              settings={settings}
              signature={signature}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
