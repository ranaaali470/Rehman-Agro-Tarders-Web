"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  FileCheck,
  Loader2,
  MessageCircle,
  Minus,
  Package,
  Percent,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CustomerDrawer } from "@/components/admin/customers/customer-drawer";
import { A4DocumentPreview } from "./a4-preview";
import {
  calculateDocumentTotals,
  formatPKRCurrency,
} from "@/lib/calculations";
import {
  downloadDocumentPdf,
  printDocument,
  shareDocumentViaWhatsApp,
} from "@/lib/document-export";
import {
  convertQuotationToInvoiceAction,
  duplicateDocumentAction,
  saveDocumentAction,
} from "@/app/admin/(portal)/documents/actions";
import { cn, formatNumber } from "@/lib/utils";
import type {
  BusinessSettings,
  Customer,
  DiscountType,
  DocumentItemRecord,
  DocumentRecord,
  DocumentStatus,
  DocumentType,
  Product,
  QuoteRequest,
  Signature,
} from "@/types/database";

interface BuilderLineItem {
  key: string;
  product_id: string | null;
  name: string;
  uom: string;
  qty: number;
  price: number;
  discount_type: DiscountType;
  discount_value: number;
  gst_percent: number;
}

interface DocumentBuilderProps {
  mode: "create" | "edit";
  documentType: DocumentType;
  settings: BusinessSettings;
  initialCustomers: Customer[];
  products: Product[];
  signatures: Signature[];
  defaultRefNumber: string;
  existingDocument?: DocumentRecord;
  existingItems?: DocumentItemRecord[];
  preselectedCustomerId?: string;
  prefillQuoteRequest?: QuoteRequest | null;
}

function makeKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function DocumentBuilder({
  mode,
  documentType,
  settings,
  initialCustomers,
  products,
  signatures,
  defaultRefNumber,
  existingDocument,
  existingItems,
  preselectedCustomerId,
  prefillQuoteRequest,
}: DocumentBuilderProps) {
  const router = useRouter();
  const printPreviewRef = useRef<HTMLDivElement | null>(null);
  const isQuotation = documentType === "quotation";

  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const initialCustomer = useMemo(() => {
    const id = existingDocument?.customer_id || preselectedCustomerId;
    return customers.find((c) => c.id === id) || null;
  }, [customers, existingDocument?.customer_id, preselectedCustomerId]);

  // Document fields
  const [savedDocId, setSavedDocId] = useState<string | undefined>(existingDocument?.id);
  const [refNumber, setRefNumber] = useState(
    existingDocument?.ref_number || defaultRefNumber
  );
  const [date, setDate] = useState(
    existingDocument?.date || new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<DocumentStatus>(
    existingDocument?.status || (isQuotation ? "draft" : "unpaid")
  );

  // Customer snapshot
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    existingDocument?.customer_id || initialCustomer?.id || null
  );
  const [customerName, setCustomerName] = useState(
    existingDocument?.customer_name ||
      initialCustomer?.company_name ||
      prefillQuoteRequest?.company ||
      prefillQuoteRequest?.name ||
      ""
  );
  const [customerAddress, setCustomerAddress] = useState(
    existingDocument?.customer_address || initialCustomer?.address || ""
  );
  const [customerNtn, setCustomerNtn] = useState(
    existingDocument?.customer_ntn || initialCustomer?.ntn || ""
  );
  const [customerStrn, setCustomerStrn] = useState(
    existingDocument?.customer_strn || initialCustomer?.strn || ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    existingDocument?.customer_phone ||
      initialCustomer?.phone ||
      prefillQuoteRequest?.phone ||
      ""
  );

  // Fully automatic document title: "Quotation For {Customer}" or "Invoice For {Customer}"
  const autoTitle = useMemo(() => {
    const prefix = isQuotation ? "Quotation For" : "Invoice For";
    const trimmed = customerName.trim();
    return trimmed ? `${prefix} ${trimmed}` : isQuotation ? "Quotation" : "Invoice";
  }, [isQuotation, customerName]);

  // Line items initialization
  const [items, setItems] = useState<BuilderLineItem[]>(() => {
    if (existingItems && existingItems.length > 0) {
      return existingItems.map((it) => ({
        key: it.id || makeKey(),
        product_id: it.product_id,
        name: it.name,
        uom: it.uom,
        qty: Number(it.qty),
        price: Number(it.price),
        discount_type: it.discount_type,
        discount_value: Number(it.discount_value),
        gst_percent: Number(it.gst_percent),
      }));
    }
    if (prefillQuoteRequest && prefillQuoteRequest.requested_products?.length > 0) {
      return prefillQuoteRequest.requested_products.map((rp) => {
        const matched = products.find(
          (p) => p.id === rp.product_id || p.name.toLowerCase() === rp.name.toLowerCase()
        );
        return {
          key: makeKey(),
          product_id: matched?.id ?? null,
          name: matched?.name ?? rp.name,
          uom: matched?.uom ?? rp.uom ?? "Bag",
          qty: Number(rp.qty) || 1,
          price: Number(matched?.price ?? rp.price ?? 0),
          discount_type: settings.default_discount_type,
          discount_value: 0,
          gst_percent: Number(settings.default_gst_percent ?? 0),
        };
      });
    }
    return [];
  });

  // Discounts, GST sync, taxes & charges
  const hasExistingDiscount =
    Number(existingDocument?.overall_discount_value ?? 0) > 0 ||
    (existingItems ?? []).some((i) => Number(i.discount_value) > 0);
  const [showDiscounts, setShowDiscounts] = useState<boolean>(
    settings.always_allow_discounts || hasExistingDiscount
  );

  const [applySameGst, setApplySameGst] = useState<boolean>(false);
  const [sharedGstPercent, setSharedGstPercent] = useState<number>(
    Number(settings.default_gst_percent ?? 18)
  );

  const [overallDiscountType, setOverallDiscountType] = useState<DiscountType>(
    existingDocument?.overall_discount_type || settings.default_discount_type
  );
  const [overallDiscountValue, setOverallDiscountValue] = useState<number>(
    Number(existingDocument?.overall_discount_value ?? 0)
  );
  const [otherTaxPercent, setOtherTaxPercent] = useState<number>(
    Number(existingDocument?.other_tax_percent ?? 0)
  );
  const [otherCharges, setOtherCharges] = useState<number>(
    Number(existingDocument?.other_charges ?? 0)
  );
  const [note, setNote] = useState<string>(
    existingDocument?.note ??
      (prefillQuoteRequest?.message
        ? `${settings.default_note || ""}\nCustomer Inquiry: ${prefillQuoteRequest.message}`.trim()
        : settings.default_note || "")
  );
  const [signatureId, setSignatureId] = useState<string>(
    existingDocument !== undefined
      ? existingDocument.signature_id || ""
      : signatures[0]?.id || ""
  );

  // UI states
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [paidEditConfirmed, setPaidEditConfirmed] = useState(
    !(mode === "edit" && !isQuotation && existingDocument?.status === "paid")
  );
  const [convertConfirmOpen, setConvertConfirmOpen] = useState(false);

  const [isSaving, startSaveTransition] = useTransition();
  const [isDuplicating, startDuplicateTransition] = useTransition();
  const [isConverting, startConvertTransition] = useTransition();
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isSharingWa, setIsSharingWa] = useState(false);

  // Shared pure calculation engine — single source of truth
  const totals = useMemo(
    () =>
      calculateDocumentTotals({
        items,
        overall_discount_type: overallDiscountType,
        overall_discount_value: overallDiscountValue,
        other_tax_percent: otherTaxPercent,
        other_charges: otherCharges,
      }),
    [items, overallDiscountType, overallDiscountValue, otherTaxPercent, otherCharges]
  );

  const selectedSignature = useMemo(
    () => signatures.find((s) => s.id === signatureId) || null,
    [signatures, signatureId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.company_name, c.manager_name, c.phone, c.ntn, c.strn]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [customers, customerSearch]);

  const websiteProducts = useMemo(
    () => products.filter((p) => p.show_on_website),
    [products]
  );

  const filteredWebProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return websiteProducts;
    return websiteProducts.filter((p) =>
      [p.name, p.brand, p.category, p.packing]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [websiteProducts, catalogSearch]);

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomerId(customer.id);
    setCustomerName(customer.company_name);
    setCustomerAddress(customer.address || "");
    setCustomerNtn(customer.ntn || "");
    setCustomerStrn(customer.strn || "");
    setCustomerPhone(customer.phone || "");
    setCustomerDropdownOpen(false);
    setCustomerSearch("");
  };

  const adjustCatalogProductQty = (product: Product, delta: number) => {
    setItems((prev) => {
      const idx = prev.findIndex((row) => row.product_id === product.id);
      if (idx === -1) {
        if (delta <= 0) return prev;
        return [
          ...prev,
          {
            key: makeKey(),
            product_id: product.id,
            name: product.name,
            uom: product.uom || "Bag",
            qty: delta,
            price: Number(product.price),
            discount_type: settings.default_discount_type,
            discount_value: 0,
            gst_percent: applySameGst
              ? sharedGstPercent
              : Number(settings.default_gst_percent ?? 0),
          },
        ];
      }

      const nextQty = prev[idx].qty + delta;
      if (nextQty <= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      return prev.map((row, i) => (i === idx ? { ...row, qty: nextQty } : row));
    });
  };

  const handleAddCustomItem = () => {
    setItems((prev) => [
      ...prev,
      {
        key: makeKey(),
        product_id: null,
        name: "",
        uom: "Bag",
        qty: 1,
        price: 0,
        discount_type: settings.default_discount_type,
        discount_value: 0,
        gst_percent: applySameGst ? sharedGstPercent : Number(settings.default_gst_percent ?? 0),
      },
    ]);
  };

  const updateItem = (index: number, patch: Partial<BuilderLineItem>) => {
    setItems((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    setItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleToggleSameGst = (checked: boolean) => {
    setApplySameGst(checked);
    if (checked) {
      setItems((prev) => prev.map((row) => ({ ...row, gst_percent: sharedGstPercent })));
    }
  };

  const handleSharedGstChange = (val: number) => {
    const safe = Number.isFinite(val) ? Math.max(0, Math.min(100, val)) : 0;
    setSharedGstPercent(safe);
    if (applySameGst) {
      setItems((prev) => prev.map((row) => ({ ...row, gst_percent: safe })));
    }
  };

  const buildPayload = () => {
    const nonEmptyItems = items.filter((it) => it.name.trim().length > 0);
    if (!customerName.trim()) {
      toast.error("Please select or enter a customer name");
      return null;
    }
    if (!refNumber.trim()) {
      toast.error("Please enter a reference number");
      return null;
    }
    if (nonEmptyItems.length === 0) {
      toast.error("Select at least one product from the list above");
      return null;
    }
    return {
      id: savedDocId,
      type: documentType,
      ref_number: refNumber.trim(),
      title: autoTitle,
      status,
      customer_id: selectedCustomerId,
      customer_name: customerName.trim(),
      customer_address: customerAddress.trim(),
      customer_ntn: customerNtn.trim(),
      customer_strn: customerStrn.trim(),
      customer_phone: customerPhone.trim(),
      date,
      other_tax_percent: otherTaxPercent,
      other_charges: otherCharges,
      overall_discount_type: overallDiscountType,
      overall_discount_value: overallDiscountValue,
      note,
      signature_id: signatureId || null,
      items: nonEmptyItems.map((it) => ({
        product_id: it.product_id,
        name: it.name.trim(),
        uom: it.uom.trim() || "Bag",
        qty: it.qty,
        price: it.price,
        discount_type: it.discount_type,
        discount_value: it.discount_value,
        gst_percent: it.gst_percent,
      })),
      quote_request_id: prefillQuoteRequest?.id || null,
    };
  };

  const handleSave = () => {
    const payload = buildPayload();
    if (!payload) return;

    startSaveTransition(async () => {
      const res = await saveDocumentAction(payload);
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to save document");
        return;
      }
      setSavedDocId(res.data.id);
      toast.success(
        `${isQuotation ? "Quotation" : "Invoice"} ${res.data.ref_number} saved`
      );
      const basePath = isQuotation ? "/admin/quotations" : "/admin/invoices";
      router.push(`${basePath}/${res.data.id}`);
      router.refresh();
    });
  };

  const handleDuplicate = () => {
    if (!savedDocId) {
      toast.error("Save this document first before duplicating");
      return;
    }
    startDuplicateTransition(async () => {
      const res = await duplicateDocumentAction(savedDocId);
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to duplicate document");
        return;
      }
      toast.success(`Duplicated as ${res.data.ref_number}`);
      const basePath =
        res.data.type === "quotation" ? "/admin/quotations" : "/admin/invoices";
      router.push(`${basePath}/${res.data.id}/edit`);
    });
  };

  const handleConvertToInvoice = () => {
    const payload = buildPayload();
    if (!payload) return;

    startConvertTransition(async () => {
      const saveRes = await saveDocumentAction(payload);
      if (saveRes.error || !saveRes.data) {
        toast.error(saveRes.error || "Could not save quotation before converting");
        return;
      }
      setSavedDocId(saveRes.data.id);

      const convRes = await convertQuotationToInvoiceAction(saveRes.data.id);
      if (convRes.error || !convRes.invoiceId) {
        toast.error(convRes.error || "Failed to convert quotation to invoice");
        return;
      }
      setConvertConfirmOpen(false);
      toast.success(
        "Created separate Invoice! You can adjust rates & quantities below before saving."
      );
      router.push(`/admin/invoices/${convRes.invoiceId}/edit`);
      router.refresh();
    });
  };

  const handleDownloadPdf = async () => {
    if (!printPreviewRef.current) return;
    setIsExportingPdf(true);
    try {
      const filename = await downloadDocumentPdf(
        printPreviewRef.current,
        autoTitle,
        refNumber
      );
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error("Failed to generate PDF. Try using Print → Save as PDF.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!printPreviewRef.current) return;
    setIsSharingWa(true);
    try {
      const res = await shareDocumentViaWhatsApp({
        element: printPreviewRef.current,
        title: autoTitle,
        refNumber,
        customerName: customerName || "Customer",
        customerPhone,
        grandTotal: totals.grand_total,
        type: documentType,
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

  const backHref = isQuotation ? "/admin/quotations" : "/admin/invoices";

  return (
    <div className="flex flex-col flex-1">
      {/* Paid Invoice Confirmation Gate */}
      <Dialog open={!paidEditConfirmed} onOpenChange={(open) => !open && router.push(backHref)}>
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-warning">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              Edit Paid Invoice?
            </DialogTitle>
            <DialogDescription>
              Invoice <strong className="text-on-surface">{refNumber}</strong> is already marked{" "}
              <strong className="text-on-surface">Paid</strong>. Modifying items or prices may
              affect your accounting totals and payment balance. Do you want to continue editing?
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => router.push(`${backHref}/${savedDocId}`)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setPaidEditConfirmed(true)}>
              Yes, Edit Paid Invoice
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Single-Row Compact Sticky Action Header */}
      <header className="no-print bg-surface/95 backdrop-blur-sm border-b border-outline-variant px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sticky top-14 lg:top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={backHref}
            aria-label="Back to list"
            className="w-8 h-8 rounded-md bg-surface-variant text-on-surface flex items-center justify-center hover:bg-outline-variant shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </Link>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1 className="font-headline text-[15px] sm:text-[16px] font-bold text-on-surface truncate">
              {autoTitle}
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-primary-container text-primary font-label text-[11px] tabular-nums ring-1 ring-inset ring-primary/15 shrink-0">
              {refNumber || "—"}
            </span>
          </div>
        </div>

        {/* Compact Grouped Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-surface-variant/80 border border-outline-variant">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPreviewModalOpen(true)}
              className="h-7 px-2.5 text-[12px] bg-surface text-primary shadow-2xs hover:bg-primary-container/60"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="h-7 px-2 text-[12px] text-on-surface hover:bg-surface"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">PDF</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={printDocument}
              className="h-7 px-2 text-[12px] text-on-surface hover:bg-surface"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleShareWhatsApp}
              disabled={isSharingWa}
              className="h-7 px-2 text-[12px] text-accent hover:bg-accent-container/60 hover:text-accent"
            >
              {isSharingWa ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">WhatsApp</span>
            </Button>
          </div>

          {savedDocId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDuplicate}
              disabled={isDuplicating}
              className="h-8"
            >
              {isDuplicating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden xl:inline">Duplicate</span>
            </Button>
          )}

          {isQuotation && status !== "converted" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConvertConfirmOpen(true)}
              disabled={isConverting}
              className="h-8"
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Convert to Invoice</span>
              <span className="sm:hidden">Convert</span>
            </Button>
          )}

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="h-8 px-3.5"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{savedDocId ? "Save Changes" : "Save"}</span>
          </Button>
        </div>
      </header>

      {/* Mobile Grand Total Bar */}
      <div className="no-print lg:hidden bg-primary text-on-primary px-4 py-2 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-300">
            Grand Total
          </span>
          <span className="font-headline text-[15px] font-bold text-white tabular-nums">
            {formatPKRCurrency(totals.grand_total)}
          </span>
        </div>
        <span className="font-label text-[11px] text-emerald-300 tabular-nums">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </div>

      {/* FULL-WIDTH COMPACT PROFESSIONAL BILLING WORKSPACE */}
      <main className="no-print p-3.5 sm:p-5 flex flex-col gap-4 max-w-6xl w-full mx-auto">
        {/* ROW 1: Customer (Billed To) + Document Info */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Customer Card (7 cols) */}
          <div className="lg:col-span-7 bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-[13.5px] font-semibold text-on-surface">
                Customer (Billed To)
              </h2>
              <button
                type="button"
                onClick={() => setAddCustomerOpen(true)}
                className="inline-flex items-center gap-1 text-primary font-label text-[12px] hover:underline cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add new customer</span>
              </button>
            </div>

            {/* Searchable Customer Picker */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-subtle" />
              <Input
                type="text"
                value={customerSearch}
                onFocus={() => setCustomerDropdownOpen(true)}
                onChange={(e) => {
                  setCustomerSearch(e.target.value);
                  setCustomerDropdownOpen(true);
                }}
                placeholder="Search saved customers to select & autofill..."
                className="h-8 pl-8 text-[12.5px]"
              />
              {customerDropdownOpen && (
                <div className="absolute z-30 mt-1 w-full rounded-md border border-outline-variant bg-surface shadow-lg max-h-52 overflow-y-auto">
                  {filteredCustomers.length === 0 ? (
                    <div className="p-2.5 text-[12px] text-text-secondary flex items-center justify-between">
                      <span>No saved customer matches</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerDropdownOpen(false);
                          setAddCustomerOpen(true);
                        }}
                        className="font-label text-primary hover:underline cursor-pointer"
                      >
                        + Create new
                      </button>
                    </div>
                  ) : (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCustomer(c)}
                        className="w-full px-3 py-2 text-left hover:bg-surface-tinted border-b border-outline-variant/60 last:border-b-0 flex flex-col cursor-pointer"
                      >
                        <span className="font-label text-[12.5px] text-on-surface">
                          {c.company_name}
                        </span>
                        <span className="font-body text-[11.5px] text-text-secondary truncate">
                          {[c.address, c.ntn ? `NTN: ${c.ntn}` : ""]
                            .filter(Boolean)
                            .join(" • ")}
                        </span>
                      </button>
                    ))
                  )}
                  <button
                    type="button"
                    onClick={() => setCustomerDropdownOpen(false)}
                    className="w-full py-1.5 text-center font-label text-[11px] text-text-subtle bg-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    Close list
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-text-secondary">
                  Customer Name <span className="text-danger">*</span>
                </span>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="PAKGEN LIMITED"
                  className="h-8 text-[12.5px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-text-secondary">Address</span>
                <Input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="365MW Thermal Mehmood Kot"
                  className="h-8 text-[12.5px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-text-secondary">Customer NTN</span>
                <Input
                  value={customerNtn}
                  onChange={(e) => setCustomerNtn(e.target.value)}
                  placeholder="0786-171-7"
                  className="h-8 text-[12.5px] tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-text-secondary">Customer STRN</span>
                <Input
                  value={customerStrn}
                  onChange={(e) => setCustomerStrn(e.target.value)}
                  placeholder="04-09-9999-105-82"
                  className="h-8 text-[12.5px] tabular-nums"
                />
              </label>
            </div>
          </div>

          {/* Document Details Card (5 cols) */}
          <div className="lg:col-span-5 bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[13.5px] font-semibold text-on-surface">
                  {isQuotation ? "Quotation Details" : "Invoice Details"}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-surface-tinted border border-outline-variant font-label text-[11px] text-primary">
                  {isQuotation ? "Auto Quotation" : "Auto Invoice"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-text-secondary">Reference #</span>
                  <Input
                    value={refNumber}
                    onChange={(e) => setRefNumber(e.target.value)}
                    className="h-8 text-[12.5px] tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-text-secondary">Date</span>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-8 text-[12.5px] tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-text-secondary">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DocumentStatus)}
                    disabled={status === "converted"}
                    className="flex h-8 w-full rounded-md border border-outline-variant bg-surface px-2.5 text-[12.5px] text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  >
                    {isQuotation ? (
                      <>
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="accepted">Accepted</option>
                        {status === "converted" && (
                          <option value="converted">Converted</option>
                        )}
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

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-text-secondary">Signature</span>
                  <select
                    value={signatureId}
                    onChange={(e) => setSignatureId(e.target.value)}
                    className="flex h-8 w-full rounded-md border border-outline-variant bg-surface px-2.5 text-[12.5px] text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  >
                    <option value="">None (blank line)</option>
                    {signatures.map((sig) => (
                      <option key={sig.id} value={sig.id}>
                        {sig.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="px-2.5 py-2 rounded-md bg-surface-tinted border border-outline-variant text-[12px] text-text-secondary truncate">
              <strong className="text-on-surface">Print Title:</strong>{" "}
              <span className="text-primary font-label uppercase">{autoTitle}</span>
            </div>
          </div>
        </section>

        {/* ROW 2: Compact Website Products Quick-Select Strip */}
        <section className="bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <h2 className="font-title text-[13.5px] font-semibold text-on-surface">
                Products List
              </h2>
              <span className="text-[11.5px] text-text-secondary">
                ({websiteProducts.length} visible on web — tap to add)
              </span>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-subtle" />
              <Input
                type="search"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filter products..."
                className="h-8 pl-8 text-[12px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {filteredWebProducts.map((prod) => {
              const selectedItem = items.find((it) => it.product_id === prod.id);
              const isSelected = Boolean(selectedItem);
              return (
                <div
                  key={prod.id}
                  className={cn(
                    "px-2.5 py-2 rounded-md border flex items-center justify-between gap-2 transition-colors",
                    isSelected
                      ? "bg-accent-container/40 border-accent/60"
                      : "bg-surface-tinted/40 border-outline-variant hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {prod.image_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={prod.image_url}
                        alt={prod.name}
                        className="w-8 h-8 rounded object-cover border border-outline-variant bg-[#F8FAFC] shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded bg-surface-variant flex items-center justify-center text-text-subtle shrink-0">
                        <Package className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-label text-[12px] text-on-surface truncate flex items-center gap-1">
                        {isSelected && <Check className="w-3 h-3 text-accent shrink-0" />}
                        <span className="truncate">{prod.name}</span>
                      </p>
                      <p className="font-body text-[11px] text-text-secondary tabular-nums">
                        {formatPKRCurrency(prod.price)} / {prod.uom}
                      </p>
                    </div>
                  </div>

                  {isSelected && selectedItem ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustCatalogProductQty(prod, -1)}
                        aria-label={`Decrease ${prod.name}`}
                        className="w-6 h-6 rounded bg-surface border border-outline-variant flex items-center justify-center hover:bg-surface-variant cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-label text-[12px] tabular-nums">
                        {selectedItem.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustCatalogProductQty(prod, 1)}
                        aria-label={`Increase ${prod.name}`}
                        className="w-6 h-6 rounded bg-accent text-on-accent flex items-center justify-center hover:opacity-90 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => adjustCatalogProductQty(prod, 1)}
                      className="h-7 px-2 rounded border border-primary/20 bg-primary-container/60 text-primary hover:bg-primary-container font-label text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ROW 3: Precision Compact Line Items Table */}
        <section className="bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-4 py-3 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <h2 className="font-title text-[13.5px] font-semibold text-on-surface">
                Line Items ({items.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Compact Same GST Toggle */}
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-surface-tinted border border-outline-variant">
                <Switch
                  tone="primary"
                  checked={applySameGst}
                  onCheckedChange={handleToggleSameGst}
                  aria-label="Apply same GST to all lines"
                />
                <span className="font-label text-[11.5px] text-on-surface">Same GST %</span>
                {applySameGst && (
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={sharedGstPercent}
                    onChange={(e) => handleSharedGstChange(parseFloat(e.target.value))}
                    aria-label="Shared GST percentage"
                    className="w-12 h-6 px-1.5 rounded border border-outline-variant bg-surface text-[11.5px] text-right tabular-nums"
                  />
                )}
              </div>

              {!showDiscounts && (
                <button
                  type="button"
                  onClick={() => setShowDiscounts(true)}
                  className="inline-flex items-center gap-1 font-label text-[12px] text-primary hover:underline cursor-pointer"
                >
                  <Percent className="w-3 h-3" />
                  Add discount
                </button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomItem}
                className="h-7 px-2.5 text-[12px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Custom Item
              </Button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-text-secondary">
              No items selected yet. Click <strong>+ Add</strong> on any product above or{" "}
              <strong>+ Custom Item</strong> to start.
            </div>
          ) : (
            <>
              {/* Desktop Compact Spreadsheet Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-variant/70 border-b border-outline-variant text-[10.5px] uppercase tracking-wider text-text-secondary font-label">
                      <th className="py-2 pl-3 pr-1.5 w-7 text-center">#</th>
                      <th className="py-2 px-1.5 min-w-[190px]">Product</th>
                      <th className="py-2 px-1.5 w-[64px] text-center">UOM</th>
                      <th className="py-2 px-1.5 w-[56px] text-right">Qty</th>
                      <th className="py-2 px-1.5 w-[88px] text-right">Rate</th>
                      {showDiscounts && (
                        <th className="py-2 px-1.5 w-[96px] text-center">Discount</th>
                      )}
                      <th className="py-2 px-1.5 w-[54px] text-right">GST%</th>
                      <th className="py-2 px-1.5 w-[76px] text-right">GST Amt</th>
                      <th className="py-2 px-1.5 w-[104px] text-right">Total</th>
                      <th className="py-2 pl-1 pr-3 w-[64px] text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/80">
                    {items.map((row, idx) => {
                      const calc = totals.lines[idx];
                      return (
                        <tr key={row.key} className="hover:bg-surface-tinted/40">
                          <td className="py-2 pl-3 pr-1.5 text-center font-label text-[12px] text-text-subtle tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-1.5">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => updateItem(idx, { name: e.target.value })}
                              placeholder="Product or service name"
                              className="w-full h-8 rounded border border-outline-variant bg-surface px-2 text-[12.5px] text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                            />
                          </td>
                          <td className="py-2 px-1.5">
                            <input
                              type="text"
                              value={row.uom}
                              onChange={(e) => updateItem(idx, { uom: e.target.value })}
                              className="w-full h-8 rounded border border-outline-variant bg-surface px-1.5 text-[12px] text-center text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                            />
                          </td>
                          <td className="py-2 px-1.5">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.qty}
                              onChange={(e) =>
                                updateItem(idx, { qty: parseFloat(e.target.value) || 0 })
                              }
                              className="w-full h-8 rounded border border-outline-variant bg-surface px-1.5 text-[12.5px] text-right tabular-nums text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                            />
                          </td>
                          <td className="py-2 px-1.5">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.price}
                              onChange={(e) =>
                                updateItem(idx, { price: parseFloat(e.target.value) || 0 })
                              }
                              className="w-full h-8 rounded border border-outline-variant bg-surface px-1.5 text-[12.5px] text-right tabular-nums text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                            />
                          </td>
                          {showDiscounts && (
                            <td className="py-2 px-1.5">
                              {/* Sleek Unified Joined Input + %/Rs Toggle */}
                              <div className="flex h-8 w-full rounded border border-outline-variant bg-surface overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={row.discount_value}
                                  onChange={(e) =>
                                    updateItem(idx, {
                                      discount_value: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  aria-label={`Discount for ${row.name || `item ${idx + 1}`}`}
                                  className="w-full min-w-0 bg-transparent px-1.5 text-[12.5px] text-right tabular-nums text-on-surface focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(idx, {
                                      discount_type:
                                        row.discount_type === "percent" ? "fixed" : "percent",
                                    })
                                  }
                                  title="Click to switch between % and PKR"
                                  className="px-1.5 border-l border-outline-variant bg-surface-variant/80 text-[11px] font-label text-primary hover:bg-primary-container shrink-0 cursor-pointer"
                                >
                                  {row.discount_type === "percent" ? "%" : "Rs"}
                                </button>
                              </div>
                            </td>
                          )}
                          <td className="py-2 px-1.5">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              disabled={applySameGst}
                              value={row.gst_percent}
                              onChange={(e) =>
                                updateItem(idx, {
                                  gst_percent: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-full h-8 rounded border border-outline-variant bg-surface px-1.5 text-[12.5px] text-right tabular-nums text-on-surface disabled:bg-surface-variant disabled:opacity-60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                            />
                          </td>
                          <td className="py-2 px-1.5 text-right font-body text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                            {formatNumber(calc?.line_gst ?? 0, 2)}
                          </td>
                          <td className="py-2 px-1.5 text-right font-label text-[12.5px] text-on-surface tabular-nums whitespace-nowrap">
                            {formatPKRCurrency(calc?.line_total ?? 0)}
                          </td>
                          <td className="py-2 pl-1 pr-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => moveItem(idx, -1)}
                                disabled={idx === 0}
                                aria-label="Move item up"
                                className="p-1 rounded text-text-subtle hover:bg-surface-variant hover:text-on-surface disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(idx, 1)}
                                disabled={idx === items.length - 1}
                                aria-label="Move item down"
                                className="p-1 rounded text-text-subtle hover:bg-surface-variant hover:text-on-surface disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeItem(idx)}
                                aria-label="Remove item"
                                className="p-1 rounded text-danger/80 hover:bg-danger-container hover:text-danger cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Editable Line Item Cards */}
              <div className="md:hidden divide-y divide-outline-variant">
                {items.map((row, idx) => {
                  const calc = totals.lines[idx];
                  return (
                    <div key={row.key} className="p-3.5 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-[11.5px] text-primary">
                          Item #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-label text-[13px] text-on-surface tabular-nums">
                            {formatPKRCurrency(calc?.line_total ?? 0)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            aria-label="Remove item"
                            className="p-1 rounded text-danger hover:bg-danger-container"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-8">
                          <Input
                            value={row.name}
                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                            placeholder="Product name"
                            className="h-8 text-[12.5px]"
                          />
                        </div>
                        <div className="col-span-4">
                          <Input
                            value={row.uom}
                            onChange={(e) => updateItem(idx, { uom: e.target.value })}
                            placeholder="UOM"
                            className="h-8 text-[12.5px]"
                          />
                        </div>
                        <label className="col-span-4 flex flex-col gap-0.5">
                          <span className="text-[10.5px] font-label text-text-secondary">Qty</span>
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={row.qty}
                            onChange={(e) =>
                              updateItem(idx, { qty: parseFloat(e.target.value) || 0 })
                            }
                            className="h-8 text-[12.5px] tabular-nums"
                          />
                        </label>
                        <label className="col-span-4 flex flex-col gap-0.5">
                          <span className="text-[10.5px] font-label text-text-secondary">Rate</span>
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={row.price}
                            onChange={(e) =>
                              updateItem(idx, { price: parseFloat(e.target.value) || 0 })
                            }
                            className="h-8 text-[12.5px] tabular-nums"
                          />
                        </label>
                        <label className="col-span-4 flex flex-col gap-0.5">
                          <span className="text-[10.5px] font-label text-text-secondary">GST %</span>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            disabled={applySameGst}
                            value={row.gst_percent}
                            onChange={(e) =>
                              updateItem(idx, {
                                gst_percent: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="h-8 text-[12.5px] tabular-nums"
                          />
                        </label>
                        {showDiscounts && (
                          <div className="col-span-12 flex flex-col gap-0.5">
                            <span className="text-[10.5px] font-label text-text-secondary">
                              Discount
                            </span>
                            <div className="flex h-8 rounded border border-outline-variant bg-surface overflow-hidden">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={row.discount_value}
                                onChange={(e) =>
                                  updateItem(idx, {
                                    discount_value: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 text-[12.5px] tabular-nums focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(idx, {
                                    discount_type:
                                      row.discount_type === "percent" ? "fixed" : "percent",
                                  })
                                }
                                className="px-2.5 border-l border-outline-variant bg-surface-variant text-[11px] font-label text-primary"
                              >
                                {row.discount_type === "percent" ? "%" : "Rs"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* ROW 4: Compact Discounts/Terms (Left) + Totals Summary (Right) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Adjustments & Terms */}
          <div className="lg:col-span-7 bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col gap-3">
            <h2 className="font-title text-[13.5px] font-semibold text-on-surface">
              Discounts, Taxes &amp; Terms
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {showDiscounts && (
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-text-secondary">
                    Overall Discount
                  </span>
                  <div className="flex h-8 rounded-md border border-outline-variant bg-surface overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={overallDiscountValue}
                      onChange={(e) =>
                        setOverallDiscountValue(parseFloat(e.target.value) || 0)
                      }
                      className="w-full min-w-0 bg-transparent px-2 text-[12.5px] tabular-nums text-on-surface focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setOverallDiscountType((prev) =>
                          prev === "percent" ? "fixed" : "percent"
                        )
                      }
                      className="px-2 border-l border-outline-variant bg-surface-variant/80 font-label text-[11px] text-primary hover:bg-primary-container shrink-0 cursor-pointer"
                    >
                      {overallDiscountType === "percent" ? "%" : "Rs"}
                    </button>
                  </div>
                </div>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-text-secondary">Other Tax %</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={otherTaxPercent}
                  onChange={(e) => setOtherTaxPercent(parseFloat(e.target.value) || 0)}
                  className="h-8 text-[12.5px] tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-text-secondary">
                  Other Charges (PKR)
                </span>
                <Input
                  type="number"
                  step="any"
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(parseFloat(e.target.value) || 0)}
                  className="h-8 text-[12.5px] tabular-nums"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-text-secondary">Terms &amp; Notes</span>
              <Textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Validity, delivery instructions, loading terms..."
                className="min-h-[68px] text-[12.5px] py-2"
              />
            </label>
          </div>

          {/* Right: Compact Totals Summary */}
          <div className="lg:col-span-5 bg-surface rounded-lg border border-outline-variant border-t-2 border-t-primary p-4 shadow-[var(--shadow-card)] flex flex-col gap-3">
            <h2 className="font-title text-[13.5px] font-semibold text-on-surface">
              Totals Summary
            </h2>

            <div className="flex flex-col gap-1.5 text-[13px]">
              <div className="flex justify-between">
                <span className="text-text-secondary">Sub Total</span>
                <span className="tabular-nums font-medium text-on-surface">
                  {formatPKRCurrency(totals.sub_total)}
                </span>
              </div>
              {totals.discount_total > 0 && (
                <div className="flex justify-between">
                  <span className="text-text-secondary">Discount</span>
                  <span className="tabular-nums font-medium text-danger">
                    - {formatPKRCurrency(totals.discount_total)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-text-secondary">GST Total</span>
                <span className="tabular-nums text-on-surface">
                  {formatPKRCurrency(totals.gst_total)}
                </span>
              </div>
              {totals.other_tax_amount > 0 && (
                <div className="flex justify-between">
                  <span className="text-text-secondary">Other Tax ({otherTaxPercent}%)</span>
                  <span className="tabular-nums text-on-surface">
                    {formatPKRCurrency(totals.other_tax_amount)}
                  </span>
                </div>
              )}
              {totals.other_charges !== 0 && (
                <div className="flex justify-between">
                  <span className="text-text-secondary">Other Charges</span>
                  <span className="tabular-nums text-on-surface">
                    {formatPKRCurrency(totals.other_charges)}
                  </span>
                </div>
              )}
            </div>

            <div className="px-3 py-2.5 rounded-md bg-primary-container/60 border border-primary/15 flex justify-between items-center gap-2">
              <span className="font-label text-[12.5px] uppercase tracking-wide text-primary">
                Grand Total
              </span>
              <span className="font-headline text-[18px] font-bold text-primary tabular-nums">
                {formatPKRCurrency(totals.grand_total)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPreviewModalOpen(true)}
              >
                <Eye className="w-3.5 h-3.5" />
                Preview A4
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {savedDocId ? "Save Changes" : "Save"}
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Offscreen / Print-Only A4 Sheet so direct Print, Download PDF & WhatsApp work in 1 click */}
      <div
        aria-hidden="true"
        className="hidden print:block"
        style={{ width: "100%" }}
      >
        <A4DocumentPreview
          documentId={savedDocId}
          documentType={documentType}
          title={autoTitle}
          refNumber={refNumber}
          date={date}
          customerName={customerName}
          customerAddress={customerAddress}
          customerNtn={customerNtn}
          customerStrn={customerStrn}
          items={items}
          overallDiscountType={overallDiscountType}
          overallDiscountValue={overallDiscountValue}
          otherTaxPercent={otherTaxPercent}
          otherCharges={otherCharges}
          note={note}
          settings={settings}
          signature={selectedSignature}
        />
      </div>

      {/* Offscreen fixed-width capture target for html2pdf.js */}
      <div
        aria-hidden="true"
        className="no-print"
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
          ref={printPreviewRef}
          documentId={savedDocId}
          documentType={documentType}
          title={autoTitle}
          refNumber={refNumber}
          date={date}
          customerName={customerName}
          customerAddress={customerAddress}
          customerNtn={customerNtn}
          customerStrn={customerStrn}
          items={items}
          overallDiscountType={overallDiscountType}
          overallDiscountValue={overallDiscountValue}
          otherTaxPercent={otherTaxPercent}
          otherCharges={otherCharges}
          note={note}
          settings={settings}
          signature={selectedSignature}
        />
      </div>

      {/* On-Demand Full A4 Preview Modal (Preview → Print / Download PDF / WhatsApp / Save) */}
      <Dialog open={previewModalOpen} onOpenChange={setPreviewModalOpen}>
        <DialogContent variant="modal" className="max-w-4xl p-0 overflow-hidden">
          <div className="px-6 py-4 bg-surface border-b border-outline-variant flex flex-wrap items-center justify-between gap-3 pr-14">
            <div>
              <DialogTitle className="text-title-lg">
                Print Preview — {refNumber}
              </DialogTitle>
              <DialogDescription>
                Exact A4 layout for {autoTitle}
              </DialogDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
                className="text-accent hover:bg-accent-container"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </Button>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-background max-h-[75vh] overflow-auto">
            <div className="max-w-[794px] mx-auto shadow-md">
              <A4DocumentPreview
                documentId={savedDocId}
                documentType={documentType}
                title={autoTitle}
                refNumber={refNumber}
                date={date}
                customerName={customerName}
                customerAddress={customerAddress}
                customerNtn={customerNtn}
                customerStrn={customerStrn}
                items={items}
                overallDiscountType={overallDiscountType}
                overallDiscountValue={overallDiscountValue}
                otherTaxPercent={otherTaxPercent}
                otherCharges={otherCharges}
                note={note}
                settings={settings}
                signature={selectedSignature}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inline Add Customer Drawer */}
      <CustomerDrawer
        open={addCustomerOpen}
        onOpenChange={setAddCustomerOpen}
        onSuccess={(created) => {
          setCustomers((prev) =>
            [...prev, created].sort((a, b) => a.company_name.localeCompare(b.company_name))
          );
          handleSelectCustomer(created);
        }}
      />

      {/* Convert to Invoice Confirmation Dialog */}
      <Dialog open={convertConfirmOpen} onOpenChange={setConvertConfirmOpen}>
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Convert Quotation to Separate Invoice</DialogTitle>
            <DialogDescription>
              This creates a brand-new, separate Invoice copying all items, customer details,
              discounts, and notes from this quotation, then opens the new Invoice editor so you
              can adjust rates or quantities before saving or printing.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConvertConfirmOpen(false)}
              disabled={isConverting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="accent"
              onClick={handleConvertToInvoice}
              disabled={isConverting}
            >
              {isConverting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Invoice...
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4" />
                  Create Separate Invoice
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
