import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VerifySlipClient } from "@/components/verify/verify-slip-client";
import { getPublicVerifiedDocument } from "@/lib/queries/documents";

export const dynamic = "force-dynamic";

interface VerifyPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: VerifyPageProps): Promise<Metadata> {
  const { id } = await params;
  const verified = await getPublicVerifiedDocument(id);

  if (!verified) {
    return {
      title: "Slip Not Found — Document Verification",
      robots: { index: false, follow: false },
    };
  }

  const label = verified.document.type === "invoice" ? "Invoice" : "Quotation";
  return {
    title: `Verified ${label} ${verified.document.ref_number}`,
    description: `Official verified ${label.toLowerCase()} issued by ${verified.settings.business_name} for ${verified.document.customer_name}.`,
    robots: { index: false, follow: false },
  };
}

export default async function VerifySlipPage({ params }: VerifyPageProps) {
  const { id } = await params;
  const verified = await getPublicVerifiedDocument(id);

  if (!verified) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-surface rounded-xl border border-outline-variant shadow-[var(--shadow-card)] p-6 sm:p-8 text-center flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-danger-container text-danger flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-headline text-headline-sm text-on-surface">
              Slip Could Not Be Verified
            </h1>
            <p className="font-body text-body-md text-text-secondary mt-1.5">
              We could not find a saved quotation or invoice matching{" "}
              <span className="font-mono text-xs bg-surface-variant px-1.5 py-0.5 rounded text-on-surface break-all">
                {decodeURIComponent(id)}
              </span>
              .
            </p>
          </div>

          <div className="w-full rounded-lg bg-surface-tinted border border-outline-variant p-3 text-left text-xs text-text-secondary flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              If this slip was printed as an unsaved draft or modified, please request a fresh
              verified copy from <strong>Rehman Agro Traders</strong>.
            </span>
          </div>

          <Button asChild variant="primary" className="w-full">
            <Link href="/">
              <ArrowLeft className="w-4 h-4" />
              Back to Rehman Agro Storefront
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  return <VerifySlipClient data={verified} />;
}
