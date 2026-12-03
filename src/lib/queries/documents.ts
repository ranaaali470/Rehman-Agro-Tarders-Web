import { createClient } from "@/lib/supabase/server";
import type {
  BusinessSettings,
  Customer,
  DocumentItemRecord,
  DocumentRecord,
  DocumentType,
  Payment,
  Product,
  QuoteRequest,
  Signature,
} from "@/types/database";

export const DEFAULT_SETTINGS: BusinessSettings = {
  id: 1,
  business_name: "REHMAN AGRO TRADERS",
  owner_name: "Muhammad Yasir Arfat",
  phone: "0300-2324203",
  email: "yasirarfat0448@gmail.com",
  address: "Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Pakistan",
  ntn: "7310235",
  strn: "",
  header_image_url: "/seed-assets/Header.png",
  logo_url: "/seed-assets/logo.png",
  default_gst_percent: 18,
  always_allow_discounts: true,
  default_discount_type: "percent",
  default_note:
    "1. Validity: 7 days from quotation date.\n2. Prices include standard loading at Kalar Wali warehouse unless freight is specified.",
  quotation_prefix: "QT-2026-",
  invoice_prefix: "INV-2026-",
  next_quotation_number: 1,
  next_invoice_number: 1,
  updated_at: new Date().toISOString(),
};

export interface BuilderContextData {
  settings: BusinessSettings;
  customers: Customer[];
  products: Product[];
  signatures: Signature[];
  nextRefNumber: string;
}

export async function getBuilderContext(type: DocumentType): Promise<BuilderContextData> {
  const supabase = await createClient();
  if (!supabase) {
    return {
      settings: DEFAULT_SETTINGS,
      customers: [],
      products: [],
      signatures: [],
      nextRefNumber: type === "quotation" ? "QT-2026-001" : "INV-2026-001",
    };
  }

  const [settingsRes, customersRes, productsRes, signaturesRes] = await Promise.all([
    supabase.from("business_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("customers").select("*").order("company_name", { ascending: true }),
    supabase
      .from("products")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("signatures").select("*").order("created_at", { ascending: true }),
  ]);

  const settings: BusinessSettings = (settingsRes.data as BusinessSettings) || DEFAULT_SETTINGS;
  const prefix = type === "quotation" ? settings.quotation_prefix : settings.invoice_prefix;
  const counter =
    type === "quotation" ? settings.next_quotation_number : settings.next_invoice_number;
  const nextRefNumber = `${prefix}${String(counter || 1).padStart(3, "0")}`;

  return {
    settings,
    customers: (customersRes.data ?? []) as Customer[],
    products: (productsRes.data ?? []) as Product[],
    signatures: (signaturesRes.data ?? []) as Signature[],
    nextRefNumber,
  };
}

export interface DocumentFullDetail {
  document: DocumentRecord;
  items: DocumentItemRecord[];
  settings: BusinessSettings;
  signature: Signature | null;
  linkedDocument: Pick<DocumentRecord, "id" | "type" | "ref_number" | "status"> | null;
  payments: Payment[];
}

export async function getDocumentFullDetail(
  id: string
): Promise<DocumentFullDetail | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const [docRes, itemsRes, settingsRes, paymentsRes] = await Promise.all([
    supabase.from("documents").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("document_items")
      .select("*")
      .eq("document_id", id)
      .order("position", { ascending: true }),
    supabase.from("business_settings").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("payments")
      .select("*")
      .eq("invoice_id", id)
      .order("date", { ascending: false }),
  ]);

  if (!docRes.data) return null;
  const document = docRes.data as DocumentRecord;

  let signature: Signature | null = null;
  if (document.signature_id) {
    const { data: sigData } = await supabase
      .from("signatures")
      .select("*")
      .eq("id", document.signature_id)
      .maybeSingle();
    signature = (sigData as Signature) || null;
  }

  let linkedDocument: Pick<DocumentRecord, "id" | "type" | "ref_number" | "status"> | null = null;
  const linkedId = document.converted_to_id || document.converted_from_id;
  if (linkedId) {
    const { data: linkData } = await supabase
      .from("documents")
      .select("id, type, ref_number, status")
      .eq("id", linkedId)
      .maybeSingle();
    linkedDocument = (linkData as typeof linkedDocument) || null;
  }

  return {
    document,
    items: (itemsRes.data ?? []) as DocumentItemRecord[],
    settings: (settingsRes.data as BusinessSettings) || DEFAULT_SETTINGS,
    signature,
    linkedDocument,
    payments: (paymentsRes.data ?? []) as Payment[],
  };
}

export async function getQuoteRequestById(id: string): Promise<QuoteRequest | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("quote_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return (data as QuoteRequest) || null;
}

export interface PublicVerifiedDocument {
  document: DocumentRecord;
  items: DocumentItemRecord[];
  settings: BusinessSettings;
  signature: Pick<Signature, "label" | "image_url"> | null;
}

/**
 * Fetches a single quotation or invoice for public QR slip verification (/verify/[id]).
 * Calls the SECURITY DEFINER RPC `get_public_document_verification` so strict RLS stays
 * enforced across all admin tables while allowing verification of one exact UUID or Ref#.
 */
export async function getPublicVerifiedDocument(
  lookupKey: string
): Promise<PublicVerifiedDocument | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const trimmed = decodeURIComponent(lookupKey || "").trim();
  if (!trimmed) return null;

  const { data, error } = await supabase.rpc("get_public_document_verification", {
    p_lookup: trimmed,
  });

  if (!error && data && typeof data === "object") {
    const payload = data as {
      document?: DocumentRecord;
      items?: DocumentItemRecord[];
      settings?: Partial<BusinessSettings> | null;
      signature?: Pick<Signature, "label" | "image_url"> | null;
    };
    if (payload.document) {
      return {
        document: payload.document,
        items: Array.isArray(payload.items) ? payload.items : [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(payload.settings ?? {}),
        },
        signature: payload.signature ?? null,
      };
    }
  }

  // Fallback for already signed-in admins before migration 0004 is applied
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
  if (isUuid) {
    const full = await getDocumentFullDetail(trimmed);
    if (full) {
      return {
        document: full.document,
        items: full.items,
        settings: full.settings,
        signature: full.signature,
      };
    }
  }

  return null;
}
