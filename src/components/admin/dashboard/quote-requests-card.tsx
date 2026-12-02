"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  FilePlus,
  Inbox,
  MessageCircle,
  Phone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  deleteQuoteRequestAction,
  updateQuoteRequestStatusAction,
} from "@/app/admin/(portal)/dashboard-actions";
import { formatDateDisplay } from "@/lib/utils";
import type { QuoteRequest, QuoteRequestStatus } from "@/types/database";

interface QuoteRequestsCardProps {
  initialRequests: QuoteRequest[];
}

function getStatusVariant(status: QuoteRequestStatus) {
  switch (status) {
    case "new":
      return "warning" as const;
    case "reviewed":
      return "primary-soft" as const;
    case "quoted":
      return "success" as const;
    case "archived":
      return "neutral" as const;
  }
}

function toWaLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}

export function QuoteRequestsCard({ initialRequests }: QuoteRequestsCardProps) {
  const router = useRouter();
  const [requests, setRequests] = useState<QuoteRequest[]>(initialRequests);
  const [showArchived, setShowArchived] = useState(false);
  const [isPending, startTransition] = useTransition();

  const visibleRequests = showArchived
    ? requests
    : requests.filter((r) => r.status !== "archived");
  const newCount = requests.filter((r) => r.status === "new").length;

  const handleStatus = (id: string, status: QuoteRequestStatus) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    startTransition(async () => {
      const res = await updateQuoteRequestStatusAction(id, status);
      if (res.error) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      toast.success(`Quote request marked as ${status}`);
    });
  };

  const handleDelete = (id: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== id));
    startTransition(async () => {
      const res = await deleteQuoteRequestAction(id);
      if (res.error) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      toast.success("Quote request removed");
    });
  };

  return (
    <section className="bg-surface rounded-lg border border-outline-variant shadow-[var(--shadow-card)] overflow-hidden">
      <div className="px-4 py-3 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <h2 className="font-title text-sm font-semibold text-on-surface">
            Website Quote Requests
          </h2>
          {newCount > 0 && (
            <Badge variant="warning" dot>
              {newCount} New
            </Badge>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowArchived((prev) => !prev)}
          className="text-xs font-medium text-primary hover:underline cursor-pointer"
        >
          {showArchived ? "Hide archived" : "Show archived"}
        </button>
      </div>

      {visibleRequests.length === 0 ? (
        <div className="px-4 py-5 text-center flex items-center justify-center gap-2.5 text-text-secondary">
          <Inbox className="w-4 h-4 text-text-subtle shrink-0" aria-hidden="true" />
          <p className="text-xs">
            <span className="font-semibold text-on-surface">No active quote requests</span> — website
            customer requests appear here for one-click quotation creation.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-outline-variant">
          {visibleRequests.map((req) => {
            const wa = toWaLink(req.phone);
            const items = Array.isArray(req.requested_products) ? req.requested_products : [];
            return (
              <article
                key={req.id}
                className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-surface-tinted/50 transition-colors"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-on-surface">
                      {req.name}
                    </span>
                    {req.company && (
                      <span className="text-xs text-text-secondary">
                        ({req.company})
                      </span>
                    )}
                    <Badge variant={getStatusVariant(req.status)}>
                      {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                    </Badge>
                    <span className="text-[11px] text-text-subtle tabular-nums">
                      {formatDateDisplay(req.created_at)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary tabular-nums">
                    <a
                      href={`tel:${req.phone.replace(/\s+/g, "")}`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      {req.phone}
                    </a>
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        <MessageCircle className="w-3 h-3" />
                        WhatsApp
                      </a>
                    )}
                  </div>

                  {items.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {items.map((item, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-medium tabular-nums"
                        >
                          {item.qty}× {item.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {req.message && (
                    <p className="text-xs text-text-secondary">
                      &ldquo;{req.message}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button asChild variant="accent" size="sm">
                    <Link href={`/admin/quotations/new?quoteRequestId=${req.id}`}>
                      <FilePlus className="w-3.5 h-3.5" />
                      Create Quotation
                    </Link>
                  </Button>
                  {req.status !== "archived" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      title="Archive request"
                      disabled={isPending}
                      aria-label="Archive quote request"
                      onClick={() => handleStatus(req.id, "archived")}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    title="Delete request"
                    disabled={isPending}
                    className="text-danger hover:bg-danger-container"
                    aria-label="Delete quote request"
                    onClick={() => handleDelete(req.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
