import Link from "next/link";
import {
  ChevronRight,
  Clock,
  FilePlus,
  FileText,
  PackagePlus,
  Plus,
  Receipt,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QuoteRequestsCard } from "@/components/admin/dashboard/quote-requests-card";
import { formatDateDisplay, formatPKR } from "@/lib/utils";
import type { DocumentRecord, QuoteRequest } from "@/types/database";

export const metadata = {
  title: "Admin Dashboard",
};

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

interface MonthBucket {
  key: string;
  label: string;
  quotedTotal: number;
  invoicedTotal: number;
  isCurrent: boolean;
}

function buildLastSixMonths(now: Date): MonthBucket[] {
  const buckets: MonthBucket[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "short" });
    buckets.push({
      key,
      label,
      quotedTotal: 0,
      invoicedTotal: 0,
      isCurrent: i === 0,
    });
  }
  return buckets;
}

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = `${prevMonthDate.getFullYear()}-${String(
    prevMonthDate.getMonth() + 1
  ).padStart(2, "0")}`;
  const prevMonthLabel = prevMonthDate.toLocaleDateString("en-US", { month: "short" });

  let ownerName = "Muhammad Yasir Arfat";
  let allDocs: DocumentRecord[] = [];
  let quoteRequests: QuoteRequest[] = [];
  const paymentsByInvoice = new Map<string, number>();

  if (supabase) {
    const [settingsRes, docsRes, paymentsRes, requestsRes] = await Promise.all([
      supabase.from("business_settings").select("owner_name").eq("id", 1).maybeSingle(),
      supabase
        .from("documents")
        .select("*")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("payments").select("invoice_id, amount"),
      supabase
        .from("quote_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (settingsRes.data?.owner_name) ownerName = settingsRes.data.owner_name;
    allDocs = (docsRes.data ?? []) as DocumentRecord[];
    quoteRequests = (requestsRes.data ?? []) as QuoteRequest[];

    for (const p of paymentsRes.data ?? []) {
      paymentsByInvoice.set(
        p.invoice_id,
        (paymentsByInvoice.get(p.invoice_id) ?? 0) + Number(p.amount ?? 0)
      );
    }
  }

  const monthBuckets = buildLastSixMonths(now);
  const bucketMap = new Map(monthBuckets.map((b) => [b.key, b]));

  let quotesThisMonth = 0;
  let quotesPrevMonth = 0;
  let invoicesThisMonth = 0;
  let salesThisMonth = 0;
  let salesPrevMonth = 0;
  let totalAllSales = 0;
  let outstandingAmount = 0;
  let pendingInvoicesCount = 0;

  for (const doc of allDocs) {
    const monthKey = (doc.date || "").slice(0, 7);
    const total = Number(doc.grand_total ?? 0);
    const bucket = bucketMap.get(monthKey);

    if (doc.type === "quotation") {
      if (monthKey === currentMonthKey) quotesThisMonth += 1;
      if (monthKey === prevMonthKey) quotesPrevMonth += 1;
      if (bucket) bucket.quotedTotal += total;
    } else if (doc.type === "invoice") {
      totalAllSales += total;
      if (monthKey === currentMonthKey) {
        invoicesThisMonth += 1;
        salesThisMonth += total;
      }
      if (monthKey === prevMonthKey) {
        salesPrevMonth += total;
      }
      if (bucket) bucket.invoicedTotal += total;

      if (doc.status !== "paid") {
        const paid = paymentsByInvoice.get(doc.id) ?? 0;
        const remaining = Math.max(0, total - paid);
        outstandingAmount += remaining;
        pendingInvoicesCount += 1;
      }
    }
  }

  const maxChartVal = Math.max(
    1,
    ...monthBuckets.flatMap((b) => [b.quotedTotal, b.invoicedTotal])
  );

  const quotesDelta = quotesThisMonth - quotesPrevMonth;
  const salesDeltaPct =
    salesPrevMonth > 0
      ? Math.round(((salesThisMonth - salesPrevMonth) / salesPrevMonth) * 1000) / 10
      : null;

  const recentDocs = allDocs.slice(0, 8);
  const currentMonthFull = now.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col flex-1">
      {/* Compact Workspace Header */}
      <header className="bg-surface border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="font-headline text-base sm:text-lg font-bold tracking-tight text-on-surface truncate">
            Assalam-o-Alaikum, {ownerName}
          </h1>
          <p className="text-xs text-text-secondary">
            {currentMonthFull} Overview • Rehman Agro Traders, Tehsil Jatoi
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <Button asChild variant="secondary" size="sm" className="flex-1 sm:flex-none">
            <Link href="/admin/invoices/new">
              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Invoice</span>
            </Link>
          </Button>
          <Button asChild variant="accent" size="sm" className="flex-1 sm:flex-none">
            <Link href="/admin/quotations/new">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Quotation</span>
            </Link>
          </Button>
        </div>
      </header>

      <main className="p-4 sm:p-5 flex flex-col gap-4 max-w-7xl w-full">
        {/* 4 Smart Compact KPI Cards */}
        <section
          aria-label="Key metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch"
        >
          <article className="bg-surface rounded-lg border border-outline-variant px-3.5 py-3 shadow-[var(--shadow-card)] hover:border-primary/35 transition-colors flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-secondary truncate">
                Quotations (Month)
              </p>
              <p className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums leading-tight mt-1">
                {quotesThisMonth}
              </p>
              <p className="text-[11px] font-medium text-accent mt-0.5 tabular-nums truncate">
                {quotesDelta >= 0 ? `+${quotesDelta}` : quotesDelta} vs {prevMonthLabel}
              </p>
            </div>
            <span className="w-7 h-7 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </article>

          <article className="bg-surface rounded-lg border border-outline-variant px-3.5 py-3 shadow-[var(--shadow-card)] hover:border-accent/35 transition-colors flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-secondary truncate">
                Invoices (Month)
              </p>
              <p className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums leading-tight mt-1">
                {invoicesThisMonth}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5 truncate">
                FBR NTN / STRN Verified
              </p>
            </div>
            <span className="w-7 h-7 rounded-md bg-accent-container text-accent flex items-center justify-center shrink-0">
              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </article>

          <article className="bg-surface rounded-lg border border-outline-variant px-3.5 py-3 shadow-[var(--shadow-card)] hover:border-accent/35 transition-colors flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-secondary truncate">
                Total Sales (PKR)
              </p>
              <p className="font-headline text-base sm:text-lg font-bold text-primary tabular-nums leading-tight mt-1 truncate">
                {formatPKR(totalAllSales)}
              </p>
              <p className="text-[11px] font-medium text-accent mt-0.5 tabular-nums truncate">
                {salesDeltaPct !== null
                  ? `${salesDeltaPct >= 0 ? "+" : ""}${salesDeltaPct}% vs ${prevMonthLabel}`
                  : `${formatPKR(salesThisMonth)} this month`}
              </p>
            </div>
            <span className="w-7 h-7 rounded-md bg-accent-container text-accent flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </article>

          <article className="bg-surface rounded-lg border border-outline-variant px-3.5 py-3 shadow-[var(--shadow-card)] hover:border-warning/40 transition-colors flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-secondary truncate">
                Outstanding
              </p>
              <p className="font-headline text-base sm:text-lg font-bold text-on-surface tabular-nums leading-tight mt-1 truncate">
                {formatPKR(outstandingAmount)}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5 tabular-nums truncate">
                {pendingInvoicesCount} pending {pendingInvoicesCount === 1 ? "invoice" : "invoices"}
              </p>
            </div>
            <span className="w-7 h-7 rounded-md bg-warning-container text-warning flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </article>
        </section>

        {/* Monthly Sales Chart + Compact Quick Actions */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* 6-Month Bar Chart */}
          <article className="lg:col-span-8 bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-sm font-semibold text-on-surface">
                  Monthly Revenue &amp; Quotes (PKR)
                </h2>
                <p className="text-[11px] text-text-secondary">
                  Last 6 months — Quoted volume vs Invoiced sales
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-text-secondary">Quoted</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-text-secondary">Invoiced</span>
                </div>
              </div>
            </div>

            <div className="relative grid grid-cols-6 gap-2 sm:gap-3 items-end h-36 pt-2 border-b border-outline-variant pb-1.5">
              {/* Subtle dashed gridlines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-3 bottom-6 flex flex-col justify-between"
              >
                <div className="border-t border-dashed border-outline-variant/60" />
                <div className="border-t border-dashed border-outline-variant/60" />
                <div className="border-t border-dashed border-outline-variant/60" />
              </div>

              {monthBuckets.map((b) => {
                const quotedPct =
                  b.quotedTotal > 0
                    ? Math.max(8, Math.round((b.quotedTotal / maxChartVal) * 100))
                    : 5;
                const invoicedPct =
                  b.invoicedTotal > 0
                    ? Math.max(8, Math.round((b.invoicedTotal / maxChartVal) * 100))
                    : 5;

                return (
                  <div
                    key={b.key}
                    className="relative z-10 flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div className="flex items-end gap-1 sm:gap-1.5 w-full justify-center h-28">
                      <div
                        className="w-3 sm:w-5 rounded-t bg-primary transition-all duration-200 hover:opacity-85"
                        style={{
                          height: `${quotedPct}%`,
                          opacity: b.quotedTotal > 0 ? 1 : 0.16,
                        }}
                        title={`${b.label} Quoted: ${formatPKR(b.quotedTotal)}`}
                      />
                      <div
                        className="w-3 sm:w-5 rounded-t bg-accent transition-all duration-200 hover:opacity-85"
                        style={{
                          height: `${invoicedPct}%`,
                          opacity: b.invoicedTotal > 0 ? 1 : 0.16,
                        }}
                        title={`${b.label} Invoiced: ${formatPKR(b.invoicedTotal)}`}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        b.isCurrent ? "text-primary font-bold" : "text-text-secondary"
                      }`}
                    >
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Compact Quick Actions */}
          <article className="lg:col-span-4 bg-surface rounded-lg border border-outline-variant p-4 shadow-[var(--shadow-card)] flex flex-col justify-between gap-2.5">
            <div>
              <h2 className="font-title text-sm font-semibold text-on-surface">Quick Actions</h2>
              <p className="text-[11px] text-text-secondary">
                Common billing &amp; catalog shortcuts
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Link
                href="/admin/quotations/new"
                className="group w-full px-2.5 py-2 rounded-md bg-surface-tinted border border-outline-variant hover:border-accent hover:bg-accent-container/30 flex items-center justify-between gap-2.5 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-md bg-accent text-on-accent flex items-center justify-center shrink-0">
                    <FilePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface leading-tight">
                      New Quotation
                    </p>
                    <p className="text-[11px] text-text-secondary leading-tight truncate">
                      Build PKR price quote
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-text-subtle group-hover:text-accent shrink-0 transition-colors" />
              </Link>

              <Link
                href="/admin/invoices/new"
                className="group w-full px-2.5 py-2 rounded-md bg-surface-tinted border border-outline-variant hover:border-primary hover:bg-primary-container/40 flex items-center justify-between gap-2.5 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface leading-tight">
                      New Invoice
                    </p>
                    <p className="text-[11px] text-text-secondary leading-tight truncate">
                      Issue direct tax invoice
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-text-subtle group-hover:text-primary shrink-0 transition-colors" />
              </Link>

              <Link
                href="/admin/customers"
                className="group w-full px-2.5 py-2 rounded-md bg-surface-tinted border border-outline-variant hover:border-primary hover:bg-primary-container/40 flex items-center justify-between gap-2.5 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface leading-tight">Customers</p>
                    <p className="text-[11px] text-text-secondary leading-tight truncate">
                      Company &amp; farmer profiles
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-text-subtle group-hover:text-primary shrink-0 transition-colors" />
              </Link>

              <Link
                href="/admin/products"
                className="group w-full px-2.5 py-2 rounded-md bg-surface-tinted border border-outline-variant hover:border-primary hover:bg-primary-container/40 flex items-center justify-between gap-2.5 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <PackagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface leading-tight">
                      Products Catalog
                    </p>
                    <p className="text-[11px] text-text-secondary leading-tight truncate">
                      Rates, stock &amp; storefront
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-text-subtle group-hover:text-primary shrink-0 transition-colors" />
              </Link>
            </div>
          </article>
        </section>

        {/* Website Quote Requests Inbox */}
        <QuoteRequestsCard initialRequests={quoteRequests} />

        {/* Recent Documents */}
        <section className="bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between gap-4">
            <h2 className="font-title text-sm font-semibold text-on-surface">Recent Documents</h2>
            <div className="flex items-center gap-3">
              <Link
                href="/admin/quotations"
                className="text-xs font-medium text-primary hover:underline"
              >
                All Quotations
              </Link>
              <Link
                href="/admin/invoices"
                className="text-xs font-medium text-primary hover:underline"
              >
                All Invoices
              </Link>
            </div>
          </div>

          {recentDocs.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-text-secondary">
              No quotations or invoices created yet. Click{" "}
              <Link href="/admin/quotations/new" className="text-primary font-semibold hover:underline">
                New Quotation
              </Link>{" "}
              to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-variant/60 border-b border-outline-variant">
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                      Reference #
                    </th>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                      Type
                    </th>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                      Customer
                    </th>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                      Date
                    </th>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary text-right">
                      Grand Total
                    </th>
                    <th className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {recentDocs.map((doc) => {
                    const href =
                      doc.type === "quotation"
                        ? `/admin/quotations/${doc.id}`
                        : `/admin/invoices/${doc.id}`;
                    return (
                      <tr key={doc.id} className="hover:bg-surface-tinted/60 transition-colors">
                        <td className="px-4 py-2.5 text-xs font-semibold text-primary tabular-nums whitespace-nowrap">
                          <Link href={href} className="hover:underline">
                            {doc.ref_number}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-text-secondary capitalize whitespace-nowrap">
                          {doc.type}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium text-on-surface">
                          {doc.customer_name}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-text-secondary tabular-nums whitespace-nowrap">
                          {formatDateDisplay(doc.date)}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-semibold text-on-surface text-right tabular-nums whitespace-nowrap">
                          {formatPKR(doc.grand_total)}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <Badge variant={getStatusVariant(doc.status)}>
                            {doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
