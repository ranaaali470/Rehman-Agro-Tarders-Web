import Link from "next/link";
import { ArrowLeft, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-lg border border-outline-variant bg-surface p-8 text-center shadow-[var(--shadow-card)] flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-md bg-primary text-on-primary flex items-center justify-center">
          <Sprout className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-label text-label-md text-accent uppercase tracking-wider">404</p>
          <h1 className="font-headline text-headline-sm text-on-surface">Page not found</h1>
          <p className="font-body text-body-md text-text-secondary">
            The page or document you requested could not be found.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild variant="primary">
            <Link href="/">
              <ArrowLeft className="w-4 h-4" />
              Back to Storefront
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin">Admin Portal</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
