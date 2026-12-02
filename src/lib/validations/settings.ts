import { z } from "zod";

export const businessSettingsSchema = z.object({
  business_name: z.string().trim().min(2, "Business name is required").max(200),
  owner_name: z.string().trim().min(2, "Owner name is required").max(150),
  phone: z.string().trim().min(5, "Phone number is required").max(50),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().min(3, "Address is required").max(400),
  ntn: z.string().trim().max(60).optional().or(z.literal("")),
  strn: z.string().trim().max(60).optional().or(z.literal("")),
  default_gst_percent: z.coerce
    .number()
    .finite()
    .min(0, "GST % cannot be negative")
    .max(100, "GST % cannot exceed 100"),
  always_allow_discounts: z.boolean().default(true),
  default_discount_type: z.enum(["percent", "fixed"]).default("percent"),
  default_note: z.string().max(2000).optional().or(z.literal("")),
  quotation_prefix: z.string().trim().min(1, "Quotation prefix is required").max(30),
  invoice_prefix: z.string().trim().min(1, "Invoice prefix is required").max(30),
  next_quotation_number: z.coerce
    .number()
    .int("Must be a whole number")
    .min(1, "Counter must be at least 1"),
  next_invoice_number: z.coerce
    .number()
    .int("Must be a whole number")
    .min(1, "Counter must be at least 1"),
});

export type BusinessSettingsFormInput = z.input<typeof businessSettingsSchema>;
export type BusinessSettingsFormValues = z.infer<typeof businessSettingsSchema>;
