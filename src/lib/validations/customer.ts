import { z } from "zod";

export const customerSchema = z.object({
  company_name: z
    .string()
    .trim()
    .min(2, "Company or customer name must be at least 2 characters")
    .max(200, "Company name is too long"),
  manager_name: z
    .string()
    .trim()
    .max(120, "Manager name is too long")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(40, "Phone number is too long").optional().or(z.literal("")),
  address: z.string().trim().max(400, "Address is too long").optional().or(z.literal("")),
  ntn: z.string().trim().max(60, "NTN is too long").optional().or(z.literal("")),
  strn: z.string().trim().max(60, "STRN is too long").optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  notes: z.string().trim().max(1000, "Notes are too long").optional().or(z.literal("")),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;
