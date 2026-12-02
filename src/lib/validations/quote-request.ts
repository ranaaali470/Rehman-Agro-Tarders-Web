import { z } from "zod";

export const requestedProductItemSchema = z.object({
  product_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(200),
  qty: z.coerce.number().finite().positive().max(100_000).default(1),
  uom: z.string().trim().max(40).optional(),
  price: z.coerce.number().finite().min(0).optional(),
});

export const quoteRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your name")
    .max(150, "Name is too long"),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone or WhatsApp number")
    .max(40, "Phone number is too long"),
  company: z.string().trim().max(200, "Company name is too long").optional().or(z.literal("")),
  message: z.string().trim().max(1500, "Message is too long").optional().or(z.literal("")),
  requested_products: z.array(requestedProductItemSchema).default([]),
});

export type QuoteRequestFormInput = z.input<typeof quoteRequestSchema>;
export type QuoteRequestFormValues = z.infer<typeof quoteRequestSchema>;
