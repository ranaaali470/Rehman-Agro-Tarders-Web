"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronRight,
  Loader2,
  Pencil,
  Phone,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CustomerDrawer } from "./customer-drawer";
import { deleteCustomerAction } from "@/app/admin/(portal)/customers/actions";
import { getInitials } from "@/lib/utils";
import type { Customer } from "@/types/database";

export interface CustomerWithCounts extends Customer {
  quotation_count: number;
  invoice_count: number;
}

interface CustomersClientProps {
  initialCustomers: CustomerWithCounts[];
}

export function CustomersClient({ initialCustomers }: CustomersClientProps) {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerWithCounts[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<CustomerWithCounts | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.company_name, c.manager_name, c.phone, c.ntn, c.strn, c.address, c.email]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [customers, search]);

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setDrawerOpen(true);
  };

  const handleSaved = (saved: Customer) => {
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === saved.id);
      if (exists) {
        return prev.map((c) =>
          c.id === saved.id
            ? { ...saved, quotation_count: c.quotation_count, invoice_count: c.invoice_count }
            : c
        );
      }
      return [{ ...saved, quotation_count: 0, invoice_count: 0 }, ...prev];
    });
    router.refresh();
  };

  const handleConfirmDelete = () => {
    if (!deletingCustomer) return;
    const target = deletingCustomer;
    startDeleteTransition(async () => {
      const res = await deleteCustomerAction(target.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setCustomers((prev) => prev.filter((c) => c.id !== target.id));
      toast.success(`Deleted ${target.company_name}`);
      setDeletingCustomer(null);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Page Header */}
      <header className="bg-surface border-b border-outline-variant px-4 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-sm sm:text-headline-md text-on-surface">
            Customers
          </h1>
          <p className="font-body text-body-md text-text-secondary mt-0.5">
            Corporate power plants, agricultural estates, and farm buyers
          </p>
        </div>
        <Button
          type="button"
          variant="accent"
          onClick={handleOpenAdd}
          className="shrink-0 w-full sm:w-auto"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>Add Customer</span>
        </Button>
      </header>

      <main className="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl w-full">
        {/* Search Bar & Count */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="w-full max-w-md">
            <label className="relative block">
              <span className="sr-only">Search customers</span>
              <span
                className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center text-text-subtle"
                aria-hidden="true"
              >
                <Search className="w-4 h-4" />
              </span>
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by company, contact person, phone, or NTN..."
                className="pl-10"
              />
            </label>
          </div>
          <span className="font-label text-label-md text-text-secondary tabular-nums">
            {filtered.length} {filtered.length === 1 ? "Customer" : "Customers"}
            {search.trim() ? ` of ${customers.length}` : ""}
          </span>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <section className="bg-surface rounded-lg border border-outline-variant p-10 text-center shadow-[var(--shadow-card)] flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
              <Users className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1 max-w-md">
              <h2 className="font-title text-title-lg text-on-surface">
                {search.trim() ? "No matching customers" : "No customers yet"}
              </h2>
              <p className="font-body text-body-md text-text-secondary">
                {search.trim()
                  ? `No customer profiles match "${search}". Try another keyword or clear search.`
                  : "Add your first corporate account or farmer profile to speed up quotation and invoice creation."}
              </p>
            </div>
            {search.trim() ? (
              <Button variant="outline" onClick={() => setSearch("")}>
                Clear Search
              </Button>
            ) : (
              <Button variant="accent" onClick={handleOpenAdd}>
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                Add Customer
              </Button>
            )}
          </section>
        ) : (
          <>
            {/* Desktop Table */}
            <section className="hidden md:block bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-tinted border-b border-outline-variant">
                      <th className="px-6 py-3.5 font-label text-label-md text-text-secondary">
                        Company Name
                      </th>
                      <th className="px-6 py-3.5 font-label text-label-md text-text-secondary">
                        Contact Person
                      </th>
                      <th className="px-6 py-3.5 font-label text-label-md text-text-secondary">
                        Phone
                      </th>
                      <th className="px-6 py-3.5 font-label text-label-md text-text-secondary">
                        NTN / STRN
                      </th>
                      <th className="px-6 py-3.5 font-label text-label-md text-text-secondary text-right">
                        Quotes / Inv
                      </th>
                      <th className="px-6 py-3.5 font-label text-label-md text-text-secondary text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filtered.map((customer, idx) => (
                      <tr
                        key={customer.id}
                        className="hover:bg-surface-tinted/60 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <Link
                            href={`/admin/customers/${customer.id}`}
                            className="flex items-center gap-3 group"
                          >
                            <span
                              className={`w-9 h-9 rounded-md flex items-center justify-center font-label text-label-md shrink-0 ${
                                idx % 2 === 0
                                  ? "bg-primary-container text-on-primary-container"
                                  : "bg-accent-container text-on-accent-container"
                              }`}
                            >
                              {getInitials(customer.company_name)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-label text-label-lg text-primary group-hover:underline truncate">
                                {customer.company_name}
                              </p>
                              <p className="font-body text-body-sm text-text-secondary truncate max-w-xs">
                                {customer.address || "No address provided"}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-6 py-4 font-body text-body-md text-on-surface">
                          {customer.manager_name || (
                            <span className="text-text-subtle">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 font-body text-body-md text-text-secondary tabular-nums whitespace-nowrap">
                          {customer.phone || <span className="text-text-subtle">—</span>}
                        </td>
                        <td className="px-6 py-4 font-body text-body-sm text-on-surface tabular-nums">
                          <div>{customer.ntn || <span className="text-text-subtle">No NTN</span>}</div>
                          {customer.strn && (
                            <div className="text-text-subtle text-[11px]">
                              STRN: {customer.strn}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm tabular-nums">
                            {customer.quotation_count}Q · {customer.invoice_count}I
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Edit ${customer.company_name}`}
                              onClick={() => handleOpenEdit(customer)}
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Delete ${customer.company_name}`}
                              className="text-danger hover:bg-danger-container hover:text-danger"
                              onClick={() => setDeletingCustomer(customer)}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            <Button
                              asChild
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`View ${customer.company_name} profile`}
                            >
                              <Link href={`/admin/customers/${customer.id}`}>
                                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Mobile Cards */}
            <section className="md:hidden flex flex-col gap-3">
              {filtered.map((customer) => (
                <article
                  key={customer.id}
                  className="bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/admin/customers/${customer.id}`}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <span className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center font-label text-label-md shrink-0">
                        {getInitials(customer.company_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-label text-label-lg text-primary truncate">
                          {customer.company_name}
                        </p>
                        {customer.manager_name && (
                          <p className="font-body text-body-sm text-text-secondary truncate">
                            {customer.manager_name}
                          </p>
                        )}
                      </div>
                    </Link>
                    <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm tabular-nums shrink-0">
                      {customer.quotation_count}Q · {customer.invoice_count}I
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-body-sm text-text-secondary pt-2 border-t border-outline-variant">
                    <div className="flex items-center gap-1.5 tabular-nums truncate">
                      <Phone className="w-3.5 h-3.5 text-text-subtle shrink-0" />
                      <span className="truncate">{customer.phone || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums truncate">
                      <Building2 className="w-3.5 h-3.5 text-text-subtle shrink-0" />
                      <span className="truncate">NTN: {customer.ntn || "—"}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
                    <Link
                      href={`/admin/customers/${customer.id}`}
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      View Profile
                    </Link>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(customer)}
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="danger-outline"
                        size="icon-sm"
                        aria-label={`Delete ${customer.company_name}`}
                        onClick={() => setDeletingCustomer(customer)}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </main>

      {/* Add / Edit Slide-Over Drawer */}
      <CustomerDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        customer={editingCustomer}
        onSuccess={handleSaved}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingCustomer)}
        onOpenChange={(open) => !open && setDeletingCustomer(null)}
      >
        <DialogContent variant="modal">
          <DialogHeader>
            <DialogTitle>Delete Customer</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-on-surface">{deletingCustomer?.company_name}</strong>?
              Existing quotations and invoices will keep their saved customer snapshot and will not
              be deleted.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingCustomer(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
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
