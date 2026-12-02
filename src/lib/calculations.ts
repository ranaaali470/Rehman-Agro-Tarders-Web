import type { DiscountType } from "@/types/database";

export interface CalculationLineInput {
  qty?: number | string | null;
  price?: number | string | null;
  discount_type?: DiscountType | null;
  discount_value?: number | string | null;
  gst_percent?: number | string | null;
}

export interface CalculationDocumentInput {
  items: CalculationLineInput[];
  overall_discount_type?: DiscountType | null;
  overall_discount_value?: number | string | null;
  other_tax_percent?: number | string | null;
  other_charges?: number | string | null;
}

export interface CalculatedLineItem {
  qty: number;
  price: number;
  discount_type: DiscountType;
  discount_value: number;
  gst_percent: number;
  line_base: number;
  line_discount: number;
  taxable: number;
  line_gst: number;
  line_total: number;
}

export interface CalculatedDocumentTotals {
  lines: CalculatedLineItem[];
  sub_total: number;
  line_discount_total: number;
  overall_discount_amount: number;
  discount_total: number;
  taxable_total: number;
  gst_total: number;
  other_tax_amount: number;
  other_charges: number;
  grand_total: number;
}

/**
 * Safely parse numeric inputs from forms or DB rows.
 */
export function toSafeNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Round monetary values consistently to 2 decimal places.
 */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Format PKR currency with thousands separators and 2 decimals.
 */
export function formatPKRCurrency(amount: number | string | null | undefined): string {
  const safe = roundMoney(toSafeNumber(amount));
  return `PKR ${safe.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Calculate a single line item before document-level overall discounts.
 */
export function calculateLineItem(input: CalculationLineInput): CalculatedLineItem {
  const qty = Math.max(0, toSafeNumber(input.qty));
  const price = Math.max(0, toSafeNumber(input.price));
  const discount_type: DiscountType = input.discount_type === "fixed" ? "fixed" : "percent";
  const rawDiscountVal = Math.max(0, toSafeNumber(input.discount_value));
  const gst_percent = Math.max(0, toSafeNumber(input.gst_percent));

  const rawBase = qty * price;
  const rawDiscount =
    discount_type === "percent"
      ? (rawBase * Math.min(rawDiscountVal, 100)) / 100
      : rawDiscountVal;
  const clampedDiscount = Math.min(rawDiscount, rawBase);
  const rawTaxable = rawBase - clampedDiscount;
  const rawGst = (rawTaxable * gst_percent) / 100;
  const rawTotal = rawTaxable + rawGst;

  const line_base = roundMoney(rawBase);
  const line_discount = roundMoney(clampedDiscount);
  const taxable = roundMoney(rawTaxable);
  const line_gst = roundMoney(rawGst);
  const line_total = roundMoney(rawTotal);

  return {
    qty,
    price,
    discount_type,
    discount_value: rawDiscountVal,
    gst_percent,
    line_base,
    line_discount,
    taxable,
    line_gst,
    line_total,
  };
}

/**
 * Single source of truth for all quotation and invoice calculations.
 * Used identically by the Quotation Builder UI, Live A4 Preview, PDF export, and Server Actions.
 *
 * Rules:
 *   Line item:
 *     line_base = qty * price
 *     line_discount = (discount_type == 'percent') ? line_base * discount_value / 100 : discount_value
 *     taxable = line_base - line_discount
 *     line_gst = taxable * gst_percent / 100
 *     line_total = taxable + line_gst
 *
 *   Document level:
 *     sub_total = sum(line_base)
 *     overall_discount = percent of net-of-line-discount subtotal, or fixed
 *     discount_total = sum(line_discount) + overall_discount
 *     gst_total = sum(line_gst) (overall discount applied proportionally before GST so tax stays accurate)
 *     other_tax_amount = (sub_total - discount_total) * other_tax_percent / 100
 *     grand_total = sub_total - discount_total + gst_total + other_tax_amount + other_charges
 */
export function calculateDocumentTotals(
  input: CalculationDocumentInput
): CalculatedDocumentTotals {
  const safeItems = Array.isArray(input.items) ? input.items : [];
  const lines = safeItems.map(calculateLineItem);

  const sub_total = roundMoney(lines.reduce((acc, l) => acc + l.line_base, 0));
  const line_discount_total = roundMoney(
    lines.reduce((acc, l) => acc + l.line_discount, 0)
  );
  const netAfterLineDiscounts = roundMoney(Math.max(0, sub_total - line_discount_total));

  const overallType: DiscountType =
    input.overall_discount_type === "fixed" ? "fixed" : "percent";
  const rawOverallVal = Math.max(0, toSafeNumber(input.overall_discount_value));
  const rawOverallDiscount =
    overallType === "percent"
      ? (netAfterLineDiscounts * Math.min(rawOverallVal, 100)) / 100
      : rawOverallVal;
  const overall_discount_amount = roundMoney(
    Math.min(rawOverallDiscount, netAfterLineDiscounts)
  );

  const discount_total = roundMoney(line_discount_total + overall_discount_amount);
  const taxable_total = roundMoney(Math.max(0, sub_total - discount_total));

  // Apply overall discount proportionally across lines before GST so tax remains exact
  let gst_total: number;
  if (overall_discount_amount > 0 && netAfterLineDiscounts > 0) {
    const retentionFactor =
      (netAfterLineDiscounts - overall_discount_amount) / netAfterLineDiscounts;
    const rawAdjustedGst = lines.reduce((acc, line) => {
      const adjustedTaxable = line.taxable * retentionFactor;
      return acc + (adjustedTaxable * line.gst_percent) / 100;
    }, 0);
    gst_total = roundMoney(rawAdjustedGst);
  } else {
    gst_total = roundMoney(lines.reduce((acc, l) => acc + l.line_gst, 0));
  }

  const otherTaxPercent = Math.max(0, toSafeNumber(input.other_tax_percent));
  const other_tax_amount = roundMoney((taxable_total * otherTaxPercent) / 100);
  const other_charges = roundMoney(toSafeNumber(input.other_charges));

  const grand_total = roundMoney(
    taxable_total + gst_total + other_tax_amount + other_charges
  );

  return {
    lines,
    sub_total,
    line_discount_total,
    overall_discount_amount,
    discount_total,
    taxable_total,
    gst_total,
    other_tax_amount,
    other_charges,
    grand_total,
  };
}
