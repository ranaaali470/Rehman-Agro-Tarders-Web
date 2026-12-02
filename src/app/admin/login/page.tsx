import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ShieldCheck, Sprout } from "lucide-react";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Admin Login",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; setup?: string }>;
}) {
  const params = await searchParams;
  const { isConfigured } = getSupabaseConfig();

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-7xl w-full mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md px-3 py-2 font-label text-label-md text-text-secondary hover:bg-surface hover:text-primary transition-colors duration-150"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Public Storefront
        </Link>
      </div>

      <main className="w-full max-w-md mx-auto my-8">
        <div className="rounded-lg border border-outline-variant bg-surface p-6 sm:p-8 shadow-[var(--shadow-card)] flex flex-col gap-6">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="h-12 w-12 rounded-md bg-primary text-on-primary flex items-center justify-center shadow-sm">
              <Sprout className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-sm text-primary tracking-tight">
                REHMAN AGRO TRADERS
              </h1>
              <p className="font-body text-body-md text-text-secondary">
                Admin Portal — Quotations, Invoices &amp; Catalog
              </p>
            </div>
          </div>

          {!isConfigured && (
            <div className="rounded-md border border-warning/40 bg-warning-container p-4 text-on-warning-container flex flex-col gap-2">
              <div className="flex items-center gap-2 font-label text-label-md">
                <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                Supabase Setup Required
              </div>
              <p className="font-body text-body-sm leading-relaxed">
                Copy <code className="rounded bg-surface/70 px-1.5 py-0.5 font-mono text-[11px]">.env.example</code> to{" "}
                <code className="rounded bg-surface/70 px-1.5 py-0.5 font-mono text-[11px]">.env.local</code>, add your{" "}
                <code className="rounded bg-surface/70 px-1.5 py-0.5 font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="rounded bg-surface/70 px-1.5 py-0.5 font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, run the SQL migrations in{" "}
                <code className="rounded bg-surface/70 px-1.5 py-0.5 font-mono text-[11px]">supabase/migrations</code>, and create an admin user in Supabase Auth.
              </p>
            </div>
          )}

          <LoginForm nextPath={params.next} isConfigured={isConfigured} />

          <div className="pt-4 border-t border-outline-variant flex items-center justify-center gap-2 text-body-sm text-text-subtle">
            <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Authorized admin access only • Kalar Wali, Tehsil Jatoi</span>
          </div>
        </div>
      </main>

      <footer className="text-center text-body-sm text-text-subtle py-2">
        © {new Date().getFullYear()} Rehman Agro Traders. NTN: 7310235
      </footer>
    </div>
  );
}
