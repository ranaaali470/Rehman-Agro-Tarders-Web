"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-lg border border-outline-variant bg-surface p-8 text-center shadow-[var(--shadow-card)] flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-danger-container text-danger flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-sm text-on-surface">
            Something went wrong
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            We encountered an unexpected error loading this page. Please try again or return to
            the storefront.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button type="button" variant="primary" onClick={reset}>
            <RotateCcw className="w-4 h-4" />
            Try Again
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Home className="w-4 h-4" />
              Go Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
