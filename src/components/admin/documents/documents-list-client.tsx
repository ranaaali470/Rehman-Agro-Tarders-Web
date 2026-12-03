"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  Eye,
  FileCheck,
  FileText,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { A4DocumentPreview } from "./a4-preview";
import {
  convertQuotationToInvoiceAction,
  deleteDocumentAction,
  duplicateDocumentAction,
  getDocumentForExportAction,
} from "@/app/admin/(portal)/documents/actions";
import {
  downloadDocumentPdf,
  shareDocumentViaWhatsApp,
} from "@/lib/document-export";
import { formatDateDisplay, formatPKR } from "@/lib/utils";
import type {
  BusinessSettings,
  DocumentItemRecord,
  DocumentRecord,
  DocumentType,
  Signature,
} from "@/types/database";

export interface DocumentListRow extends DocumentRecord {
  linked_ref_number?: string | null;
}

interface DocumentsListClientProps {
  documentType: DocumentType;
  initialDocuments: DocumentListRow[];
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

function formatStatusLabel(status: string) {
  if (status === "converted") return "Converted";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

interface PendingExportJob {
  mode: "pdf" | "whatsapp";
  document: DocumentRecord;
  items: DocumentItemRecord[];
  settings: BusinessSettings;
  signature: Signature | null;
}

export function DocumentsListClient({
  documentType,
  initialDocuments,
}: DocumentsListClientProps) {
  const router = useRouter();
  const isQuotation = documentType === "quotation";
  const basePath = isQuotation ? "/admin/quotations" : "/admin/invoices";

  const [documents, setDocuments] = useState<DocumentListRow[]>(initialDocuments);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [convertTarget, setConvertTarget] = useState<DocumentListRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentListRow | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [exportJob, setExportJob] = useState<PendingExportJob | null>(null);
  const exportPreviewRef = useRef<HTMLDivElement | null>(null);

  const [isMutating, startTransition] = useTransition();

  // Execute PDF / WhatsApp capture right after hidden A4 preview mounts
  useEffect(() => {
    if (!exportJob || !exportPreviewRef.current) return;
    let cancelled = false;

    const run = async () => {
      try {
        // Brief frame delay so images/layout paint cleanly before html2canvas captures
        await new Promise((r) => setTimeout(r, 120));
        if (cancelled || !exportPreviewRef.current) return;

        if (exportJob.mode === "pdf") {
          const filename = await downloadDocumentPdf(
            exportPreviewRef.current,
            exportJob.document.title,
            exportJob.document.ref_number
          );
          toast.success(`Downloaded ${filename}`);
        } else {
          const res = await shareDocumentViaWhatsApp({
            element: exportPreviewRef.current,
            title: exportJob.document.title,
            refNumber: exportJob.document.ref_number,
            customerName: exportJob.document.customer_name,
            customerPhone: exportJob.document.customer_phone,
            grandTotal: Number(exportJob.document.grand_total),
            type: exportJob.document.type,
          });
          if (res.mode === "fallback") {
            toast.success(`Downloaded ${res.filename} and opened WhatsApp`);
          }
        }
      } catch (err) {
        if (!(err instanceof Error && err.name === "AbortError")) {
          toast.error("Export failed. Open the document to print or retry.");
        }
      } finally {
        if (!cancelled) {
          setExportJob(null);
          setBusyDocId(null);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [exportJob]);

  const uniqueCustomers = useMemo(() => {
    const names = Array.from(new Set(documents.map((d) => d.customer_name).filter(Boolean)));
    return names.sort((a, b) => a.localeCompare(b));
  }, [documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== "all" && doc.status !== statusFilter) return false;
      if (customerFilter !== "all" && doc.customer_name !== customerFilter) return false;
      if (dateFrom && doc.date < dateFrom) return false;
      if (dateTo && doc.date > dateTo) return false;
      if (!q) return true;
      return [doc.ref_number, doc.customer_name, doc.title, doc.customer_address]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [documents, search, statusFilter, customerFilter, dateFrom, dateTo]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== "all" ||
    customerFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCustomerFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleDuplicate = (doc: DocumentListRow) => {
    setBusyDocId(doc.id);
    startTransition(async () => {
      const res = await duplicateDocumentAction(doc.id);
      setBusyDocId(null);
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to duplicate document");
        return;
      }
      toast.success(`Duplicated as ${res.data.ref_number}`);
      router.push(`${basePath}/${res.data.id}/edit`);
    });
  };

  const handleTriggerExport = async (doc: DocumentListRow, mode: "pdf" | "whatsapp") => {
    setBusyDocId(doc.id);
    const res = await getDocumentForExportAction(doc.id);
    if (res.error || !res.data) {
      setBusyDocId(null);
      toast.error(res.error || "Could not load document for export");
      return;
    }
    setExportJob({
      mode,
      ...res.data,
    });
  };

  const handleConfirmConvert = () => {
    if (!convertTarget) return;
    const target = convertTarget;
    startTransition(async () => {
      const res = await convertQuotationToInvoiceAction(target.id);
      if (res.error || !res.invoiceId) {
        toast.error(res.error || "Failed to convert quotation");
        return;
      }
      setConvertTarget(null);
      toast.success("Separate invoice created! Adjust rates or quantities below.");
      router.push(`/admin/invoices/${res.invoiceId}/edit`);
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteDocumentAction(target.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setDocuments((prev) => prev.filter((d) => d.id !== target.id));
      toast.success(`Deleted ${target.ref_number}`);
      setDeleteTarget(null);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Header */}
      <header className="bg-surface border-b border-outline-variant px-4 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-on-surface">
            {isQuotation ? "Quotations" : "Invoices"}
          </h1>
          <p className="font-body text-body-md text-text-secondary mt-0.5">
            {isQuotation
              ? "Manage price quotes, approvals, PDFs, and invoice conversions"
              : "FBR NTN / STRN verified tax invoices, payments, and PDF exports"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full sm:w-auto">
          {!isQuotation && (
            <Button asChild variant="secondary" className="flex-1 sm:flex-none">
              <Link href="/admin/quotations">
                <FileCheck className="w-4 h-4" aria-hidden="true" />
                <span>Convert from Quotation</span>
              </Link>
            </Button>
          )}
          <Button asChild variant="accent" className="flex-1 sm:flex-none">
            <Link href={`${basePath}/new`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{isQuotation ? "New Quotation" : "New Invoice"}</span>
            </Link>
          </Button>
        </div>
      </header>

      <main className="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl w-full">
        {/* Filter Bar */}
        <section
          aria-label="Document filters"
          className="bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-text-secondary">
                Search Ref # / Customer
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-subtle" />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isQuotation ? "Search QT-2026-..." : "Search INV-2026-..."}
                  className="pl-9 py-2"
                />
              </div>
            </label>
          </div>

          <div className="lg:col-span-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-text-secondary">Status</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">All Statuses</option>
                {isQuotation ? (
                  <>
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="accepted">Accepted</option>
                    <option value="converted">Converted</option>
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
          </div>

          <div className="lg:col-span-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-text-secondary">Customer</span>
              <select
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                className="flex w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">All Customers</option>
                {uniqueCustomers.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="lg:col-span-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-text-secondary">From Date</span>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="py-2 tabular-nums"
              />
            </label>
          </div>

          <div className="lg:col-span-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-text-secondary">To Date</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="py-2 tabular-nums"
              />
            </label>
          </div>
        </section>

        {/* Results Meta */}
        <div className="flex items-center justify-between gap-2 text-body-sm text-text-secondary">
          <span className="tabular-nums">
            Showing {filtered.length} {isQuotation ? "quotation(s)" : "invoice(s)"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-label text-primary hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <section className="bg-surface rounded-lg border border-outline-variant p-10 text-center shadow-[var(--shadow-card)] flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
              {isQuotation ? <FileText className="w-6 h-6" /> : <Receipt className="w-6 h-6" />}
            </div>
            <div className="flex flex-col gap-1 max-w-md">
              <h2 className="font-title text-title-lg text-on-surface">
                {hasActiveFilters
                  ? `No matching ${isQuotation ? "quotations" : "invoices"}`
                  : `No ${isQuotation ? "quotations" : "invoices"} yet`}
              </h2>
              <p className="font-body text-body-md text-text-secondary">
                {hasActiveFilters
                  ? "Adjust your filters or date range to see more records."
                  : isQuotation
                  ? "Build your first PKR quotation with live A4 preview and PDF export."
                  : "Convert an accepted quotation or create a direct tax invoice."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button asChild variant="accent">
                <Link href={`${basePath}/new`}>
                  <Plus className="w-4 h-4" />
                  {isQuotation ? "New Quotation" : "New Invoice"}
                </Link>
              </Button>
            )}
          </section>
        ) : (
          <>
            {/* Desktop Table */}
            <section className="hidden lg:block bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-tinted border-b border-outline-variant">
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Reference #
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Customer
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Date
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary text-right">
                        Total (PKR)
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                        Status
                      </th>
                      <th className="px-5 py-3.5 font-label text-label-md text-text-secondary text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filtered.map((doc) => {
                      const isRowBusy = busyDocId === doc.id;
                      return (
                        <tr
                          key={doc.id}
                          className="hover:bg-surface-tinted/60 transition-colors"
                        >
                          <td className="px-5 py-4 font-label text-label-lg text-primary tabular-nums whitespace-nowrap">
                            <Link href={`${basePath}/${doc.id}`} className="hover:underline">
                              {doc.ref_number}
                            </Link>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-label text-label-md text-on-surface">
                              {doc.customer_name}
                            </p>
                            <p className="font-body text-body-sm text-text-secondary truncate max-w-xs">
                              {doc.customer_address || doc.title}
                            </p>
                          </td>
                          <td className="px-5 py-4 font-body text-body-md text-text-secondary tabular-nums whitespace-nowrap">
                            {formatDateDisplay(doc.date)}
                          </td>
                          <td className="px-5 py-4 font-label text-label-lg text-on-surface text-right tabular-nums whitespace-nowrap">
                            {formatPKR(doc.grand_total)}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <Badge variant={getStatusVariant(doc.status)}>
                              {formatStatusLabel(doc.status)}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              <Button asChild variant="ghost" size="icon-sm" title="View">
                                <Link
                                  href={`${basePath}/${doc.id}`}
                                  aria-label={`View ${doc.ref_number}`}
                                >
                                  <Eye className="w-4 h-4" />
                                </Link>
                              </Button>
                              <Button asChild variant="ghost" size="icon-sm" title="Edit">
                                <Link
                                  href={`${basePath}/${doc.id}/edit`}
                                  aria-label={`Edit ${doc.ref_number}`}
                                >
                                  <Pencil className="w-4 h-4" />
                                </Link>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Duplicate"
                                disabled={isRowBusy}
                                aria-label={`Duplicate ${doc.ref_number}`}
                                onClick={() => handleDuplicate(doc)}
                              >
                                <Copy className="w-4 h-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Download PDF"
                                disabled={isRowBusy}
                                aria-label={`Download PDF ${doc.ref_number}`}
                                onClick={() => handleTriggerExport(doc, "pdf")}
                              >
                                {isRowBusy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Download className="w-4 h-4" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Share via WhatsApp"
                                disabled={isRowBusy}
                                className="text-accent hover:bg-accent-container hover:text-on-accent-container"
                                aria-label={`Share ${doc.ref_number} on WhatsApp`}
                                onClick={() => handleTriggerExport(doc, "whatsapp")}
                              >
                                <MessageCircle className="w-4 h-4" />
                              </Button>

                              {isQuotation &&
                                (doc.status === "converted" && doc.converted_to_id ? (
                                  <Link
                                    href={`/admin/invoices/${doc.converted_to_id}`}
                                    className="ml-1 px-2.5 py-1.5 rounded-sm bg-surface-variant text-primary font-label text-label-sm hover:bg-primary-container whitespace-nowrap tabular-nums"
                                  >
                                    {doc.linked_ref_number || "View Invoice"}
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConvertTarget(doc)}
                                    className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-primary text-on-primary font-label text-label-sm hover:opacity-90 whitespace-nowrap cursor-pointer"
                                  >
                                    <FileCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Convert</span>
                                  </button>
                                ))}

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Delete"
                                className="text-danger hover:bg-danger-container hover:text-danger"
                                aria-label={`Delete ${doc.ref_number}`}
                                onClick={() => setDeleteTarget(doc)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Mobile Cards */}
            <section className="lg:hidden flex flex-col gap-3">
              {filtered.map((doc) => {
                const isRowBusy = busyDocId === doc.id;
                return (
                  <article
                    key={doc.id}
                    className="bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`${basePath}/${doc.id}`}
                        className="font-label text-label-lg text-primary tabular-nums hover:underline"
                      >
                        {doc.ref_number}
                      </Link>
                      <Badge variant={getStatusVariant(doc.status)}>
                        {formatStatusLabel(doc.status)}
                      </Badge>
                    </div>

                    <div>
                      <p className="font-label text-label-lg text-on-surface">
                        {doc.customer_name}
                      </p>
                      <div className="flex items-center justify-between text-text-secondary mt-1">
                        <span className="font-body text-body-sm tabular-nums">
                          {formatDateDisplay(doc.date)}
                        </span>
                        <span className="font-label text-label-lg text-on-surface tabular-nums">
                          {formatPKR(doc.grand_total)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                      <div className="flex items-center gap-1">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`${basePath}/${doc.id}`}>View</Link>
                        </Button>
                        <Button asChild variant="outline" size="sm">
                          <Link href={`${basePath}/${doc.id}/edit`}>Edit</Link>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={isRowBusy}
                          aria-label="Download PDF"
                          onClick={() => handleTriggerExport(doc, "pdf")}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={isRowBusy}
                          className="text-accent"
                          aria-label="Share WhatsApp"
                          onClick={() => handleTriggerExport(doc, "whatsapp")}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </Button>
                      </div>

                      {isQuotation && doc.status !== "converted" && (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => setConvertTarget(doc)}
                        >
                          <FileCheck className="w-3.5 h-3.5" />
                          Convert
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>

      {/* Offscreen A4 Renderer for one-click List PDF/WhatsApp Export */}
      {exportJob && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-9999px",
            top: 0,
            width: "794px",
            background: "#ffffff",
            zIndex: -1,
          }}
        >
          <A4DocumentPreview
            ref={exportPreviewRef}
            documentId={exportJob.document.id}
            documentType={exportJob.document.type}
            title={exportJob.document.title}
            refNumber={exportJob.document.ref_number}
            date={exportJob.document.date}
            customerName={exportJob.document.customer_name}
            customerAddress={exportJob.document.customer_address}
            customerNtn={exportJob.document.customer_ntn}
            customerStrn={exportJob.document.customer_strn}
            items={exportJob.items}
            overallDiscountType={exportJob.document.overall_discount_type}
            overallDiscountValue={Number(exportJob.document.overall_discount_value)}
            otherTaxPercent={Number(exportJob.document.other_tax_percent)}
            otherCharges={Number(exportJob.document.other_charges)}
            note={exportJob.document.note}
            settings={exportJob.settings}
            signature={exportJob.signature}
          />
        </div>
      )}

      {/* Convert to Invoice Dialog */}
      <Dialog
        open={Boolean(convertTarget)}
        onOpenChange={(open) => !open && setConvertTarget(null)}
      >
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Convert Quotation to Invoice</DialogTitle>
            <DialogDescription>
              Convert <strong className="text-on-surface">{convertTarget?.ref_number}</strong> for{" "}
              <strong className="text-on-surface">{convertTarget?.customer_name}</strong> into a
              linked tax invoice? All items, discounts, taxes, notes, and customer snapshot will be
              copied in one atomic transaction.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => setConvertTarget(null)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button variant="accent" onClick={handleConfirmConvert} disabled={isMutating}>
              {isMutating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4" />
                  Convert to Invoice
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>
              Delete {isQuotation ? "Quotation" : "Invoice"}
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong className="text-on-surface">{deleteTarget?.ref_number}</strong>? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete} disabled={isMutating}>
              {isMutating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Permanently"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
