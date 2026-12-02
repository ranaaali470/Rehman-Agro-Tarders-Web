"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FilePlus,
  FileText,
  Loader2,
  MessageCircle,
  Pencil,
  Phone,
  Receipt,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CustomerDrawer } from "./customer-drawer";
import { deleteCustomerAction } from "@/app/admin/(portal)/customers/actions";
import { cn, formatDateDisplay, formatPKR, getInitials } from "@/lib/utils";
import type { Customer, DocumentRecord } from "@/types/database";

interface CustomerProfileClientProps {
  initialCustomer: Customer;
  quotations: DocumentRecord[];
  invoices: DocumentRecord[];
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
  if (status === "converted") return "Converted to Invoice";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function toWhatsAppUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}

export function CustomerProfileClient({
  initialCustomer,
  quotations,
  invoices,
}: CustomerProfileClientProps) {
  const router = useRouter();
  const [customer, setCustomer] = useState<Customer>(initialCustomer);
  const [activeTab, setActiveTab] = useState<"quotations" | "invoices">("quotations");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, startDeleteTransition] = useTransition();

  const waUrl = toWhatsAppUrl(customer.phone);

  const handleDelete = () => {
    startDeleteTransition(async () => {
      const res = await deleteCustomerAction(customer.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Deleted ${customer.company_name}`);
      router.push("/admin/customers");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Contextual Profile Header */}
      <header className="bg-surface border-b border-outline-variant px-4 sm:px-8 py-5 flex flex-col gap-4">
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-text-secondary hover:text-primary font-label text-label-md w-fit"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Customers</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-primary text-on-primary flex items-center justify-center font-headline text-title-lg sm:text-headline-sm shrink-0">
              {getInitials(customer.company_name)}
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-sm sm:text-headline-md text-on-surface truncate">
                {customer.company_name}
              </h1>
              <p className="font-body text-body-md text-text-secondary truncate">
                {customer.address || "No address on file"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {customer.phone && (
              <Button asChild variant="secondary">
                <a href={`tel:${customer.phone.replace(/\s+/g, "")}`}>
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>Call</span>
                </a>
              </Button>
            )}
            {waUrl && (
              <Button
                asChild
                variant="outline"
                className="text-accent border-outline-variant hover:bg-accent-container hover:text-on-accent-container"
              >
                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </Button>
            )}
            <Button asChild variant="accent">
              <Link href={`/admin/quotations/new?customerId=${customer.id}`}>
                <FilePlus className="w-4 h-4" aria-hidden="true" />
                <span>New Quotation</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl w-full">
        {/* Customer Detail Card */}
        <section className="bg-surface rounded-lg border border-outline-variant p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-outline-variant">
            <h2 className="font-title text-title-lg text-on-surface">
              Company &amp; Tax Details
            </h2>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                Edit Customer
              </Button>
              <Button
                type="button"
                variant="danger-outline"
                size="sm"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <p className="font-label text-label-sm text-text-secondary">Company Name</p>
              <p className="font-body text-body-md text-on-surface mt-1">
                {customer.company_name}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-text-secondary">Manager Name</p>
              <p className="font-body text-body-md text-on-surface mt-1">
                {customer.manager_name || "—"}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-text-secondary">Contact Number</p>
              <p className="font-body text-body-md text-primary mt-1 tabular-nums">
                {customer.phone || "—"}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-text-secondary">NTN Number</p>
              <p className="font-body text-body-md text-on-surface mt-1 tabular-nums">
                {customer.ntn || "—"}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-text-secondary">STRN Number</p>
              <p className="font-body text-body-md text-on-surface mt-1 tabular-nums">
                {customer.strn || "—"}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-text-secondary">Email</p>
              <p className="font-body text-body-md text-on-surface mt-1">
                {customer.email || "—"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="font-label text-label-sm text-text-secondary">Address</p>
              <p className="font-body text-body-md text-on-surface mt-1">
                {customer.address || "—"}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-text-secondary">Notes</p>
              <p className="font-body text-body-md text-text-secondary mt-1">
                {customer.notes || "—"}
              </p>
            </div>
          </div>
        </section>

        {/* Quotations & Invoices Tabs */}
        <section className="bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
          <div
            className="px-6 border-b border-outline-variant flex items-center gap-6"
            role="tablist"
            aria-label="Customer documents"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "quotations"}
              onClick={() => setActiveTab("quotations")}
              className={cn(
                "py-4 border-b-2 font-label text-label-lg transition-colors cursor-pointer inline-flex items-center gap-2",
                activeTab === "quotations"
                  ? "border-primary text-primary"
                  : "border-transparent text-text-secondary hover:text-on-surface"
              )}
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Quotations</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-variant text-text-secondary text-label-sm tabular-nums">
                {quotations.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "invoices"}
              onClick={() => setActiveTab("invoices")}
              className={cn(
                "py-4 border-b-2 font-label text-label-lg transition-colors cursor-pointer inline-flex items-center gap-2",
                activeTab === "invoices"
                  ? "border-primary text-primary"
                  : "border-transparent text-text-secondary hover:text-on-surface"
              )}
            >
              <Receipt className="w-4 h-4" aria-hidden="true" />
              <span>Invoices</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-variant text-text-secondary text-label-sm tabular-nums">
                {invoices.length}
              </span>
            </button>
          </div>

          {activeTab === "quotations" && (
            <div role="tabpanel" className="overflow-x-auto">
              {quotations.length === 0 ? (
                <div className="p-8 text-center text-body-md text-text-secondary">
                  No quotations created for {customer.company_name} yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-tinted border-b border-outline-variant">
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Quote #
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Title
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary text-right">
                        Amount (PKR)
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Date
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {quotations.map((q) => (
                      <tr key={q.id} className="hover:bg-surface-tinted/60">
                        <td className="px-6 py-4 font-label text-label-md text-primary tabular-nums whitespace-nowrap">
                          <Link href={`/admin/quotations/${q.id}`} className="hover:underline">
                            {q.ref_number}
                          </Link>
                        </td>
                        <td className="px-6 py-4 font-body text-body-md text-on-surface">
                          {q.title}
                        </td>
                        <td className="px-6 py-4 font-label text-label-lg text-on-surface text-right tabular-nums whitespace-nowrap">
                          {formatPKR(q.grand_total)}
                        </td>
                        <td className="px-6 py-4 font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
                          {formatDateDisplay(q.date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge variant={getStatusVariant(q.status)}>
                            {formatStatusLabel(q.status)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "invoices" && (
            <div role="tabpanel" className="overflow-x-auto">
              {invoices.length === 0 ? (
                <div className="p-8 text-center text-body-md text-text-secondary">
                  No invoices issued for {customer.company_name} yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-tinted border-b border-outline-variant">
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Invoice #
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Title
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary text-right">
                        Total (PKR)
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Date
                      </th>
                      <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-surface-tinted/60">
                        <td className="px-6 py-4 font-label text-label-md text-primary tabular-nums whitespace-nowrap">
                          <Link href={`/admin/invoices/${inv.id}`} className="hover:underline">
                            {inv.ref_number}
                          </Link>
                        </td>
                        <td className="px-6 py-4 font-body text-body-md text-on-surface">
                          {inv.title}
                        </td>
                        <td className="px-6 py-4 font-label text-label-lg text-on-surface text-right tabular-nums whitespace-nowrap">
                          {formatPKR(inv.grand_total)}
                        </td>
                        <td className="px-6 py-4 font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
                          {formatDateDisplay(inv.date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge variant={getStatusVariant(inv.status)}>
                            {formatStatusLabel(inv.status)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      </main>

      <CustomerDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={customer}
        onSuccess={(updated) => {
          setCustomer(updated);
          router.refresh();
        }}
      />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Delete Customer</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-on-surface">{customer.company_name}</strong>? Saved
              quotations and invoices will preserve their snapshot details.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Deleting...
                </>
              ) : (
                "Delete Customer"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
