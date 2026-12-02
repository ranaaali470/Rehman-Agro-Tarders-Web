export type DiscountType = "percent" | "fixed";
export type ProductCategory = "fertilizer" | "pesticide" | "seed";
export type DocumentType = "quotation" | "invoice";
export type QuotationStatus = "draft" | "sent" | "accepted" | "converted";
export type InvoiceStatus = "unpaid" | "partial" | "paid";
export type DocumentStatus = QuotationStatus | InvoiceStatus;
export type QuoteRequestStatus = "new" | "reviewed" | "quoted" | "archived";

export interface BusinessSettings {
  id: number;
  business_name: string;
  owner_name: string;
  phone: string;
  email: string | null;
  address: string;
  ntn: string | null;
  strn: string | null;
  header_image_url: string | null;
  logo_url: string | null;
  default_gst_percent: number;
  always_allow_discounts: boolean;
  default_discount_type: DiscountType;
  default_note: string | null;
  quotation_prefix: string;
  invoice_prefix: string;
  next_quotation_number: number;
  next_invoice_number: number;
  updated_at: string;
}

export interface Signature {
  id: string;
  label: string;
  image_url: string;
  created_at: string;
}

export interface Customer {
  id: string;
  company_name: string;
  manager_name: string | null;
  phone: string;
  address: string;
  ntn: string;
  strn: string;
  email: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  packing: string;
  uom: string;
  price: number;
  image_url: string | null;
  in_stock: boolean;
  show_on_website: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  type: DocumentType;
  ref_number: string;
  title: string;
  status: DocumentStatus;
  customer_id: string | null;
  customer_name: string;
  customer_address: string;
  customer_ntn: string;
  customer_strn: string;
  customer_phone: string;
  date: string;
  other_tax_percent: number;
  other_charges: number;
  overall_discount_type: DiscountType;
  overall_discount_value: number;
  note: string;
  signature_id: string | null;
  converted_from_id: string | null;
  converted_to_id: string | null;
  sub_total: number;
  discount_total: number;
  gst_total: number;
  other_tax_amount: number;
  grand_total: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentItemRecord {
  id: string;
  document_id: string;
  position: number;
  product_id: string | null;
  name: string;
  uom: string;
  qty: number;
  price: number;
  discount_type: DiscountType;
  discount_value: number;
  gst_percent: number;
}

export interface RequestedProductItem {
  product_id?: string | null;
  name: string;
  qty: number;
  uom?: string;
  price?: number;
}

export interface QuoteRequest {
  id: string;
  name: string;
  phone: string;
  company: string | null;
  message: string;
  requested_products: RequestedProductItem[];
  status: QuoteRequestStatus;
  created_at: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  amount: number;
  date: string;
  note: string;
  created_at: string;
}
