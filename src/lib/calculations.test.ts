import { describe, expect, it } from "vitest";
import {
  calculateDocumentTotals,
  calculateLineItem,
  formatPKRCurrency,
  roundMoney,
} from "./calculations";

describe("calculateLineItem", () => {
  it("handles empty, null, and invalid inputs gracefully", () => {
    const res = calculateLineItem({
      qty: "",
      price: null,
      discount_type: "percent",
      discount_value: undefined,
      gst_percent: "",
    });
    expect(res.line_base).toBe(0);
    expect(res.line_discount).toBe(0);
    expect(res.taxable).toBe(0);
    expect(res.line_gst).toBe(0);
    expect(res.line_total).toBe(0);
  });

  it("calculates zero GST without discount accurately", () => {
    const res = calculateLineItem({
      qty: 10,
      price: 10975,
      discount_type: "percent",
      discount_value: 0,
      gst_percent: 0,
    });
    expect(res.line_base).toBe(109750);
    expect(res.line_discount).toBe(0);
    expect(res.taxable).toBe(109750);
    expect(res.line_gst).toBe(0);
    expect(res.line_total).toBe(109750);
  });

  it("applies percentage discount before GST", () => {
    // 10 * 1000 = 10,000; 10% discount = 1,000; taxable = 9,000; 18% GST = 1,620; total = 10,620
    const res = calculateLineItem({
      qty: 10,
      price: 1000,
      discount_type: "percent",
      discount_value: 10,
      gst_percent: 18,
    });
    expect(res.line_base).toBe(10000);
    expect(res.line_discount).toBe(1000);
    expect(res.taxable).toBe(9000);
    expect(res.line_gst).toBe(1620);
    expect(res.line_total).toBe(10620);
  });

  it("applies fixed discount before GST and clamps to line_base", () => {
    const res = calculateLineItem({
      qty: 5,
      price: 4800,
      discount_type: "fixed",
      discount_value: 1000,
      gst_percent: 18,
    });
    expect(res.line_base).toBe(24000);
    expect(res.line_discount).toBe(1000);
    expect(res.taxable).toBe(23000);
    expect(res.line_gst).toBe(4140);
    expect(res.line_total).toBe(27140);

    // Oversized fixed discount clamps to line_base
    const clamped = calculateLineItem({
      qty: 2,
      price: 500,
      discount_type: "fixed",
      discount_value: 5000,
      gst_percent: 18,
    });
    expect(clamped.line_discount).toBe(1000);
    expect(clamped.taxable).toBe(0);
    expect(clamped.line_gst).toBe(0);
    expect(clamped.line_total).toBe(0);
  });
});

describe("calculateDocumentTotals", () => {
  it("handles an empty items array", () => {
    const res = calculateDocumentTotals({ items: [] });
    expect(res.sub_total).toBe(0);
    expect(res.discount_total).toBe(0);
    expect(res.gst_total).toBe(0);
    expect(res.other_tax_amount).toBe(0);
    expect(res.other_charges).toBe(0);
    expect(res.grand_total).toBe(0);
  });

  it("applies overall percentage discount proportionally before GST across mixed tax rates", () => {
    // Line 1: 1000 @ 0% GST
    // Line 2: 1000 @ 18% GST
    // Overall discount: 10% (200 total -> 100 on line 1, 100 on line 2)
    // Adjusted taxable: line 1 = 900 (GST 0), line 2 = 900 (GST 162)
    // Total taxable = 1800, GST = 162, Grand total = 1962
    const res = calculateDocumentTotals({
      items: [
        { qty: 1, price: 1000, gst_percent: 0 },
        { qty: 1, price: 1000, gst_percent: 18 },
      ],
      overall_discount_type: "percent",
      overall_discount_value: 10,
    });

    expect(res.sub_total).toBe(2000);
    expect(res.overall_discount_amount).toBe(200);
    expect(res.discount_total).toBe(200);
    expect(res.taxable_total).toBe(1800);
    expect(res.gst_total).toBe(162);
    expect(res.grand_total).toBe(1962);
  });

  it("applies overall fixed discount proportionally before GST and combines with line discounts", () => {
    // Line 1: 10 * 500 = 5000, 10% line discount (500) -> net 4500 @ 18% GST
    // Line 2: 5 * 1000 = 5000, 500 fixed line discount -> net 4500 @ 18% GST
    // Net after line discounts = 9000
    // Overall fixed discount = 900 (10% of 9000)
    // Taxable total = 8100, GST (18% of 8100) = 1458
    // Other tax 2% of 8100 = 162, Other charges = 2500
    // Grand total = 8100 + 1458 + 162 + 2500 = 12220
    const res = calculateDocumentTotals({
      items: [
        { qty: 10, price: 500, discount_type: "percent", discount_value: 10, gst_percent: 18 },
        { qty: 5, price: 1000, discount_type: "fixed", discount_value: 500, gst_percent: 18 },
      ],
      overall_discount_type: "fixed",
      overall_discount_value: 900,
      other_tax_percent: 2,
      other_charges: 2500,
    });

    expect(res.sub_total).toBe(10000);
    expect(res.line_discount_total).toBe(1000);
    expect(res.overall_discount_amount).toBe(900);
    expect(res.discount_total).toBe(1900);
    expect(res.taxable_total).toBe(8100);
    expect(res.gst_total).toBe(1458);
    expect(res.other_tax_amount).toBe(162);
    expect(res.other_charges).toBe(2500);
    expect(res.grand_total).toBe(12220);
  });

  it("matches a realistic Rehman Agro Traders quotation for PAKGEN LIMITED", () => {
    const res = calculateDocumentTotals({
      items: [
        { qty: 50, price: 10975, gst_percent: 18 }, // 548,750 + 98,775 GST
        { qty: 100, price: 4800, discount_type: "fixed", discount_value: 5000, gst_percent: 18 }, // 475,000 + 85,500 GST
        { qty: 20, price: 380, gst_percent: 0 }, // 7,600 + 0 GST
      ],
      other_tax_percent: 0,
      other_charges: 2500,
    });

    expect(res.sub_total).toBe(1036350);
    expect(res.discount_total).toBe(5000);
    expect(res.taxable_total).toBe(1031350);
    expect(res.gst_total).toBe(184275);
    expect(res.other_charges).toBe(2500);
    expect(res.grand_total).toBe(1218125);
  });

  it("rounds fractional cents cleanly and formats PKR with thousands separators", () => {
    expect(roundMoney(10.005)).toBe(10.01);
    expect(formatPKRCurrency(10975)).toBe("PKR 10,975.00");
    expect(formatPKRCurrency(1218125.5)).toBe("PKR 1,218,125.50");
    expect(formatPKRCurrency(null)).toBe("PKR 0.00");
  });
});
