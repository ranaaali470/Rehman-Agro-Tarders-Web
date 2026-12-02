import { z } from "zod";

export const documentLineItemSchema = z.object({
  id: z.string().optional(),
  product_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1, "Item name is required").max(240),
  uom: z.string().trim().min(1, "UOM is required").max(40).default("Bag"),
  qty: z.coerce.number().finite().min(0, "Qty cannot be negative").default(1),
  price: z.coerce.number().finite().min(0, "Price cannot be negative").default(0),
  discount_type: z.enum(["percent", "fixed"]).default("percent"),
  discount_value: z.coerce.number().finite().min(0, "Discount cannot be negative").default(0),
  gst_percent: z.coerce.number().finite().min(0, "GST % cannot be negative").max(100).default(0),
});

export const saveDocumentSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["quotation", "invoice"]),
  ref_number: z.string().trim().min(1, "Reference number is required").max(80),
  title: z.string().trim().min(1, "Document title is required").max(240),
  status: z.enum(["draft", "sent", "accepted", "converted", "unpaid", "partial", "paid"]),
  customer_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().trim().min(1, "Customer name is required").max(200),
  customer_address: z.string().trim().max(400).default(""),
  customer_ntn: z.string().trim().max(60).default(""),
  customer_strn: z.string().trim().max(60).default(""),
  customer_phone: z.string().trim().max(40).default(""),
  date: z.string().trim().min(1, "Date is required"),
  other_tax_percent: z.coerce.number().finite().min(0).max(100).default(0),
  other_charges: z.coerce.number().finite().default(0),
  overall_discount_type: z.enum(["percent", "fixed"]).default("percent"),
  overall_discount_value: z.coerce.number().finite().min(0).default(0),
  note: z.string().max(2000).default(""),
  signature_id: z.string().uuid().nullable().optional(),
  items: z.array(documentLineItemSchema).min(1, "Add at least one line item"),
  quote_request_id: z.string().uuid().nullable().optional(),
});

export const paymentSchema = z.object({
  invoice_id: z.string().uuid("Invalid invoice ID"),
  amount: z.coerce.number().finite().positive("Payment amount must be greater than zero"),
  date: z.string().trim().min(1, "Payment date is required"),
  note: z.string().trim().max(500).default(""),
});

export type SaveDocumentInput = z.input<typeof saveDocumentSchema>;
export type SaveDocumentValues = z.infer<typeof saveDocumentSchema>;
export type DocumentLineItemInput = z.input<typeof documentLineItemSchema>;
export type PaymentFormInput = z.input<typeof paymentSchema>;
