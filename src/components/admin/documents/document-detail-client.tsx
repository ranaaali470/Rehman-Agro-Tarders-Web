"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { A4DocumentPreview } from "./a4-preview";
import {
  addPaymentAction,
  convertQuotationToInvoiceAction,
  deleteDocumentAction,
  deletePaymentAction,
  duplicateDocumentAction,
  updateDocumentStatusAction,
} from "@/app/admin/(portal)/documents/actions";
import {
  downloadDocumentPdf,
  printDocument,
  shareDocumentViaWhatsApp,
} from "@/lib/document-export";
import { formatDateDisplay, formatPKR } from "@/lib/utils";
import type {
  BusinessSettings,
  DocumentItemRecord,
  DocumentRecord,
  DocumentStatus,
  Payment,
  Signature,
} from "@/types/database";

interface DocumentDetailClientProps {
  document: DocumentRecord;
  items: DocumentItemRecord[];
  settings: BusinessSettings;
  signature: Signature | null;
  linkedDocument: Pick<DocumentRecord, "id" | "type" | "ref_number" | "status"> | null;
  initialPayments: Payment[];
}

function getStatusVariant(status: string) {
  switch (status) {
    case "converted":
      return "primary" as const;
    case "accepted":
    case "paid":
      return "success" as const;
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

export function DocumentDetailClient({
  document: initialDoc,
  items,
  settings,
  signature,
  linkedDocument,
  initialPayments,
}: DocumentDetailClientProps) {
  const router = useRouter();
  const previewRef = useRef<HTMLDivElement | null>(null);
  const isQuotation = initialDoc.type === "quotation";
  const basePath = isQuotation ? "/admin/quotations" : "/admin/invoices";

  const [status, setStatus] = useState<DocumentStatus>(initialDoc.status);
  const [payments, setPayments] = useState<Payment[]>(initialPayments);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState("");

  const [convertOpen, setConvertOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isSharingWa, setIsSharingWa] = useState(false);
  const [isPending, startTransition] = useTransition();

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
  const balanceDue = Math.max(0, Number(initialDoc.grand_total) - totalPaid);

  const handleStatusChange = (nextStatus: DocumentStatus) => {
    const prev = status;
    setStatus(nextStatus);
    startTransition(async () => {
      const res = await updateDocumentStatusAction(initialDoc.id, nextStatus);
      if (res.error) {
        setStatus(prev);
        toast.error(res.error);
        return;
      }
      toast.success(`Status updated to ${nextStatus}`);
      router.refresh();
    });
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setIsExportingPdf(true);
    try {
      const filename = await downloadDocumentPdf(
        previewRef.current,
        initialDoc.title,
        initialDoc.ref_number
      );
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error("Failed to export PDF. Use Print → Save as PDF as an alternative.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!previewRef.current) return;
    setIsSharingWa(true);
    try {
      const res = await shareDocumentViaWhatsApp({
        element: previewRef.current,
        title: initialDoc.title,
        refNumber: initialDoc.ref_number,
        customerName: initialDoc.customer_name,
        customerPhone: initialDoc.customer_phone,
        grandTotal: Number(initialDoc.grand_total),
        type: initialDoc.type,
      });
      if (res.mode === "fallback") {
        toast.success(`Downloaded ${res.filename} and opened WhatsApp`);
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        toast.error("Could not share via WhatsApp");
      }
    } finally {
      setIsSharingWa(false);
    }
  };

  const handleDuplicate = () => {
    startTransition(async () => {
      const res = await duplicateDocumentAction(initialDoc.id);
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to duplicate document");
        return;
      }
      toast.success(`Duplicated as ${res.data.ref_number}`);
      router.push(`${basePath}/${res.data.id}/edit`);
    });
  };

  const handleConvert = () => {
    startTransition(async () => {
      const res = await convertQuotationToInvoiceAction(initialDoc.id);
      if (res.error || !res.invoiceId) {
        toast.error(res.error || "Failed to convert quotation");
        return;
      }
      setConvertOpen(false);
      toast.success("Separate invoice created! Adjust rates or quantities below.");
      router.push(`/admin/invoices/${res.invoiceId}/edit`);
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const res = await deleteDocumentAction(initialDoc.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Deleted ${initialDoc.ref_number}`);
      router.push(basePath);
      router.refresh();
    });
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(payAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error("Enter a valid payment amount greater than zero");
      return;
    }

    startTransition(async () => {
      const res = await addPaymentAction({
        invoice_id: initialDoc.id,
        amount: numeric,
        date: payDate,
        note: payNote,
      });
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to record payment");
        return;
      }
      setPayments((prev) => [res.data!, ...prev]);
      if (res.newStatus) setStatus(res.newStatus);
      setPayAmount("");
      setPayNote("");
      toast.success("Payment recorded");
      router.refresh();
    });
  };

  const handleDeletePayment = (paymentId: string) => {
    startTransition(async () => {
      const res = await deletePaymentAction(paymentId, initialDoc.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setPayments((prev) => prev.filter((p) => p.id !== paymentId));
      if (res.newStatus) setStatus(res.newStatus);
      toast.success("Payment removed");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Header Action Bar */}
      <header className="no-print bg-surface border-b border-outline-variant px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={basePath}
            aria-label="Back to list"
            className="w-9 h-9 rounded-md bg-surface-variant text-on-surface flex items-center justify-center hover:bg-outline-variant shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-title-lg sm:text-headline-sm text-on-surface tabular-nums">
                {initialDoc.ref_number}
              </h1>
              <Badge variant={getStatusVariant(status)}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
            </div>
            <p className="font-body text-body-sm text-text-secondary truncate">
              {initialDoc.customer_name} • {formatDateDisplay(initialDoc.date)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`${basePath}/${initialDoc.id}/edit`}>
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDuplicate}
            disabled={isPending}
          >
            <Copy className="w-3.5 h-3.5" />
            Duplicate
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Download PDF
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={printDocument}>
            <Printer className="w-3.5 h-3.5" />
            Print
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShareWhatsApp}
            disabled={isSharingWa}
            className="text-accent hover:bg-accent-container hover:text-on-accent-container"
          >
            {isSharingWa ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MessageCircle className="w-3.5 h-3.5" />
            )}
            WhatsApp
          </Button>
          {isQuotation && status !== "converted" && (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => setConvertOpen(true)}
            >
              <FileCheck className="w-3.5 h-3.5" />
              Convert to Invoice
            </Button>
          )}
        </div>
      </header>

      <main className="p-4 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start max-w-7xl w-full">
        {/* A4 Printable Document */}
        <section className="xl:col-span-8 bg-surface rounded-lg border border-outline-variant p-3 sm:p-5 shadow-[var(--shadow-card)] overflow-x-auto">
          <div className="min-w-[640px] xl:min-w-0">
            <A4DocumentPreview
              ref={previewRef}
              documentId={initialDoc.id}
              documentType={initialDoc.type}
              title={initialDoc.title}
              refNumber={initialDoc.ref_number}
              date={initialDoc.date}
              customerName={initialDoc.customer_name}
              customerAddress={initialDoc.customer_address}
              customerNtn={initialDoc.customer_ntn}
              customerStrn={initialDoc.customer_strn}
              items={items}
              overallDiscountType={initialDoc.overall_discount_type}
              overallDiscountValue={Number(initialDoc.overall_discount_value)}
              otherTaxPercent={Number(initialDoc.other_tax_percent)}
              otherCharges={Number(initialDoc.other_charges)}
              note={initialDoc.note}
              settings={settings}
              signature={signature}
            />
          </div>
        </section>

        {/* Right Info Sidebar */}
        <aside className="no-print xl:col-span-4 flex flex-col gap-5">
          {/* Status & Linked Document */}
          <div className="bg-surface rounded-lg border border-outline-variant p-5 shadow-[var(--shadow-card)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-on-surface">Document Status</h2>
              <Badge variant={getStatusVariant(status)}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
            </div>

            {status !== "converted" && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary">
                  Update Status
                </span>
                <select
                  value={status}
                  disabled={isPending}
                  onChange={(e) => handleStatusChange(e.target.value as DocumentStatus)}
                  className="flex w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface"
                >
                  {isQuotation ? (
                    <>
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="accepted">Accepted</option>
                    </>
                  ) : (
                    <>
                      <option value="unpaid">Unpaid</option>
                      <option value="partial">Partial</option>
                      <option value="paid">Paid</option>
                    </>
                  )}
                </select>
              </label>
            )}

            {linkedDocument && (
              <div className="p-3.5 rounded-md bg-primary-container/60 border border-primary/20 flex items-center justify-between gap-2">
                <div>
                  <p className="font-label text-label-sm text-text-secondary">
                    {linkedDocument.type === "invoice"
                      ? "Converted to Invoice"
                      : "Created from Quotation"}
                  </p>
                  <p className="font-label text-label-lg text-primary tabular-nums">
                    {linkedDocument.ref_number}
                  </p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link
                    href={
                      linkedDocument.type === "invoice"
                        ? `/admin/invoices/${linkedDocument.id}`
                        : `/admin/quotations/${linkedDocument.id}`
                    }
                  >
                    Open
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </Button>
              </div>
            )}

            {initialDoc.customer_id && (
              <Link
                href={`/admin/customers/${initialDoc.customer_id}`}
                className="text-label-md font-label text-primary hover:underline inline-flex items-center gap-1"
              >
                View Customer Profile ({initialDoc.customer_name})
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {/* Payments Tracking Panel (Invoices only) */}
          {!isQuotation && (
            <div className="bg-surface rounded-lg border border-outline-variant p-5 shadow-[var(--shadow-card)] flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-on-surface">Payments</h2>
                {balanceDue === 0 && (
                  <span className="inline-flex items-center gap-1 font-label text-label-sm text-accent">
                    <CheckCircle2 className="w-4 h-4" /> Settled
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 rounded-md bg-surface-tinted border border-outline-variant text-body-sm">
                <div>
                  <p className="text-text-secondary">Paid</p>
                  <p className="font-label text-label-lg text-accent tabular-nums">
                    {formatPKR(totalPaid)}
                  </p>
                </div>
                <div>
                  <p className="text-text-secondary">Balance Due</p>
                  <p className="font-label text-label-lg text-on-surface tabular-nums">
                    {formatPKR(balanceDue)}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddPayment} className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Amount (PKR)"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="py-2 text-body-sm tabular-nums"
                  />
                  <Input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="py-2 text-body-sm tabular-nums"
                  />
                </div>
                <Input
                  type="text"
                  placeholder="Note (e.g. Cash / Bank Transfer / Cheque #)"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="py-2 text-body-sm"
                />
                <Button type="submit" variant="accent" size="sm" disabled={isPending}>
                  <Plus className="w-3.5 h-3.5" />
                  Record Payment
                </Button>
              </form>

              {payments.length > 0 && (
                <div className="divide-y divide-outline-variant border-t border-outline-variant pt-2">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-body-sm"
                    >
                      <div>
                        <p className="font-label text-label-md text-on-surface tabular-nums">
                          {formatPKR(p.amount)}
                        </p>
                        <p className="text-text-secondary text-[12px]">
                          {formatDateDisplay(p.date)}
                          {p.note ? ` • ${p.note}` : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-danger hover:bg-danger-container"
                        onClick={() => handleDeletePayment(p.id)}
                        disabled={isPending}
                        aria-label="Delete payment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Danger Zone */}
          <div className="bg-surface rounded-lg border border-outline-variant p-5 shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div>
              <p className="font-label text-label-md text-on-surface">
                Delete {isQuotation ? "Quotation" : "Invoice"}
              </p>
              <p className="font-body text-body-sm text-text-secondary">
                Permanently remove this document
              </p>
            </div>
            <Button
              type="button"
              variant="danger-outline"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
          </div>
        </aside>
      </main>

      {/* Convert Confirm */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Convert Quotation to Invoice</DialogTitle>
            <DialogDescription>
              Create a new tax invoice from{" "}
              <strong className="text-on-surface">{initialDoc.ref_number}</strong>? All items,
              discounts, taxes, customer snapshot, and notes will be copied atomically.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => setConvertOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button variant="accent" onClick={handleConvert} disabled={isPending}>
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck className="w-4 h-4" />}
              Confirm &amp; Convert
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Delete {initialDoc.ref_number}?</DialogTitle>
            <DialogDescription>
              This permanently removes the document and its line items. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} disabled={isPending}>
              Delete Permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
