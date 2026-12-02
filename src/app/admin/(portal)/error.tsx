"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, LayoutDashboard, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminPortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin portal error:", error);
  }, [error]);

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-lg border border-outline-variant bg-surface p-8 text-center shadow-[var(--shadow-card)] flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-danger-container text-danger flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-sm text-on-surface">
            Could not load admin view
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            Check your Supabase connection and migrations, or retry loading this page.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button type="button" variant="primary" onClick={reset}>
            <RotateCcw className="w-4 h-4" />
            Retry
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin">
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
