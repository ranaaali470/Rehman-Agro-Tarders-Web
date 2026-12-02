import { z } from "zod";

export const productSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(200, "Product name is too long"),
  brand: z.string().trim().max(100, "Brand name is too long").optional().or(z.literal("")),
  category: z.enum(["fertilizer", "pesticide", "seed"], {
    message: "Select a valid category",
  }),
  packing: z.string().trim().max(100, "Packing description is too long").optional().or(z.literal("")),
  uom: z.string().trim().min(1, "Unit of measure (UOM) is required").max(40, "UOM is too long"),
  price: z.coerce
    .number()
    .finite("Price must be a valid number")
    .min(0, "Price cannot be negative")
    .max(100_000_000, "Price is too large"),
  image_url: z.string().trim().nullable().optional(),
  in_stock: z.boolean().default(true),
  show_on_website: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
});

export type ProductFormValues = z.infer<typeof productSchema>;
export type ProductFormInput = z.input<typeof productSchema>;
