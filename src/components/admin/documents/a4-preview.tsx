"use client";

import * as React from "react";
import {
  calculateDocumentTotals,
  formatPKRCurrency,
  type CalculationLineInput,
} from "@/lib/calculations";
import { formatDateDisplay, formatNumber } from "@/lib/utils";
import type { BusinessSettings, DiscountType, Signature } from "@/types/database";

export interface A4PreviewLineItem extends CalculationLineInput {
  name: string;
  uom: string;
}

export interface A4DocumentPreviewProps {
  title: string;
  refNumber: string;
  date: string;
  customerName: string;
  customerAddress: string;
  customerNtn: string;
  customerStrn: string;
  items: A4PreviewLineItem[];
  overallDiscountType: DiscountType;
  overallDiscountValue: number;
  otherTaxPercent: number;
  otherCharges: number;
  note: string;
  settings: Pick<
    BusinessSettings,
    | "business_name"
    | "phone"
    | "address"
    | "ntn"
    | "strn"
    | "header_image_url"
  > & {
    owner_name?: string | null;
    email?: string | null;
  };
  signature?: Pick<Signature, "label" | "image_url"> | null;
  minRows?: number;
}

const BRAND_BLUE = "#113B8C";
const BRAND_BLUE_LIGHT = "#1E56B5";

/**
 * Checks whether the built-in HD vector letterhead should be rendered.
 * Uses the built-in vector recreation when no custom uploaded header exists
 * or when the legacy default `/seed-assets/Header.png` path is stored.
 */
export function isDefaultVectorHeader(headerImageUrl?: string | null): boolean {
  if (!headerImageUrl || !headerImageUrl.trim()) return true;
  return headerImageUrl.trim() === "/seed-assets/Header.png";
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Builds a 100% self-contained HD SVG data URL recreating the official
 * Rehman Agro Traders letterhead (`1344x340`).
 * Rendering as a single `data:image/svg+xml` `<img>` ensures Chromium's native
 * vector rasterizer paints every emblem, double rule, text baseline, and ribbon
 * with pixel-exact geometry — completely immune to html2canvas CSS baseline shifts.
 */
export function buildVectorLetterheadDataUri({
  businessName,
  ownerName,
  phone,
  email,
  address,
}: {
  businessName?: string | null;
  ownerName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}): string {
  const displayBusiness = escapeXml((businessName || "REHMAN AGRO TRADERS").trim().toUpperCase());
  const displayOwner = escapeXml((ownerName || "Muhammad Yasir Arfat").trim());
  const displayPhone = escapeXml((phone || "0300-2324203").trim());
  const displayEmail = escapeXml((email || "yasirarfat0448@gmail.com").trim());
  const displayAddress = escapeXml(
    (address || "Kalar Wali, Tehsil Jatoi, District Muzaffargarh")
      .replace(/,\s*Pakistan$/i, "")
      .trim()
  );

  // Dynamically tighten horizontal scale slightly if the business name is extra long
  const rawNameLen = (businessName || "REHMAN AGRO TRADERS").trim().length;
  const titleScaleX = rawNameLen > 20 ? Math.max(0.65, (20 / rawNameLen) * 0.86) : 0.86;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1344" height="340" viewBox="0 0 1344 340">
  <rect width="1344" height="340" fill="#FFFFFF"/>

  <!-- ================= LEFT COLUMN: FFC, ENGRO, FATIMA & PROPRIETOR ================= -->

  <!-- FFC Emblem + Hollow Outlined Slab-Serif FFC -->
  <g transform="translate(12, 14) scale(1.12)">
    <polygon points="4,13 46,2 46,9 4,20" fill="${BRAND_BLUE}"/>
    <polygon points="4,23 46,12 46,19 4,30" fill="${BRAND_BLUE}"/>
    <polygon points="4,33 46,22 46,29 4,40" fill="${BRAND_BLUE}"/>
    <polygon points="4,43 46,32 46,39 4,49" fill="${BRAND_BLUE}"/>
    <polygon points="18,48 46,41 46,49 18,49" fill="${BRAND_BLUE}"/>
    <path d="M58 6 H96 V16 H87 V12 H72 V23 H84 V19 H91 V32 H84 V28 H72 V40 H78 V46 H58 V40 H63 V12 H58 Z" fill="none" stroke="${BRAND_BLUE}" stroke-width="3.2" stroke-linejoin="miter"/>
    <path d="M104 6 H142 V16 H133 V12 H118 V23 H130 V19 H137 V32 H130 V28 H118 V40 H124 V46 H104 V40 H109 V12 H104 Z" fill="none" stroke="${BRAND_BLUE}" stroke-width="3.2" stroke-linejoin="miter"/>
    <path d="M193 17 L186 19 C184 14 179 11 173 11 C164 11 159 17 159 26 C159 35 164 41 173 41 C180 41 185 38 187 32 L195 35 C191 44 183 48 172 48 C158 48 148 39 148 26 C148 13 158 4 172 4 C180 4 186 7 189 10 L191 6 H196 V17 Z" fill="none" stroke="${BRAND_BLUE}" stroke-width="3.2" stroke-linejoin="round"/>
  </g>

  <!-- ENGRO Sprout + Stylized EN + ENGRO Wordmark -->
  <g transform="translate(14, 82)">
    <g transform="scale(1.18)">
      <path d="M30 2 C24 9 23 18 30 24 C37 18 36 9 30 2 Z" fill="${BRAND_BLUE}"/>
      <path d="M13 13 C18 11 25 16 28 24 C20 25 14 20 13 13 Z" fill="${BRAND_BLUE}"/>
      <path d="M47 13 C42 11 35 16 32 24 C40 25 46 20 47 13 Z" fill="${BRAND_BLUE}"/>
      <path d="M6 27 H25 V31 H12 V34 H22 V38 H12 V41 H25 V45 H6 Z" fill="${BRAND_BLUE}"/>
      <path d="M29 27 H35 L46 39 V27 H52 V45 H46 L35 33 V45 H29 Z" fill="${BRAND_BLUE}"/>
    </g>
    <text x="72" y="53" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="800" letter-spacing="0.4" fill="${BRAND_BLUE}">ENGRO</text>
  </g>

  <!-- Fatima Pinwheel Star + Bold Italic Wordmark -->
  <g transform="translate(262, 50)">
    <g transform="scale(1.22)">
      <polygon points="18,3 25,21 11,17" fill="${BRAND_BLUE}"/>
      <polygon points="31,26 14,25 22,13" fill="${BRAND_BLUE_LIGHT}"/>
      <polygon points="5,26 16,13 21,28" fill="${BRAND_BLUE}"/>
      <circle cx="18" cy="20" r="3" fill="#0B265C"/>
    </g>
    <text x="52" y="34" font-family="Arial, Helvetica, sans-serif" font-size="39" font-weight="800" font-style="italic" letter-spacing="-0.6" fill="${BRAND_BLUE}">Fatima</text>
  </g>

  <!-- Proprietor Contact Details -->
  <text x="16" y="198" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="700" fill="${BRAND_BLUE}">Prop:</text>
  <rect x="16" y="210" width="320" height="8" fill="${BRAND_BLUE}"/>
  <text x="16" y="248" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="${BRAND_BLUE}">${displayOwner}</text>
  <text x="16" y="283" font-family="Arial, Helvetica, sans-serif" font-size="27" font-weight="700" fill="${BRAND_BLUE}">${displayPhone}</text>
  <text x="16" y="317" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="600" fill="${BRAND_BLUE}">Email: ${displayEmail}</text>

  <!-- ================= RIGHT COLUMN: TITLE, DOUBLE RULES, ADDRESS & RIBBON ================= -->

  <!-- Top Double Rule -->
  <rect x="524" y="46" width="776" height="3.5" fill="${BRAND_BLUE}"/>
  <rect x="524" y="55" width="776" height="2.5" fill="${BRAND_BLUE}"/>

  <!-- Main Business Name (Tall Bold Condensed Style, Vertically Centered Between Double Rules) -->
  <g transform="translate(912, 132) scale(${titleScaleX.toFixed(3)}, 1.08)">
    <text x="0" y="0" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="68" font-weight="800" letter-spacing="1" fill="${BRAND_BLUE}">${displayBusiness}</text>
  </g>

  <!-- Bottom Double Rule -->
  <rect x="524" y="152" width="776" height="2.5" fill="${BRAND_BLUE}"/>
  <rect x="524" y="160" width="776" height="3.5" fill="${BRAND_BLUE}"/>

  <!-- Address Line -->
  <text x="912" y="216" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="600" letter-spacing="0.2" fill="${BRAND_BLUE}">${displayAddress}</text>

  <!-- Ornamental Royal-Blue Deals-In Ribbon -->
  <g transform="translate(0, 250)">
    <!-- Left Ornamental Flourish -->
    <g transform="translate(486, 10) scale(1.45)">
      <path d="M2 12 L10 9 L14 12 L10 15 Z" fill="${BRAND_BLUE}"/>
      <rect x="12" y="10.8" width="38" height="2.4" fill="${BRAND_BLUE}"/>
      <path d="M15 7 C20 3 25 6 28 9 L50 9 V10.6 H26 C22 10.6 19 8.5 15 7 Z" fill="${BRAND_BLUE}"/>
      <path d="M15 17 C20 21 25 18 28 15 L50 15 V13.4 H26 C22 13.4 19 15.5 15 17 Z" fill="${BRAND_BLUE}"/>
    </g>

    <!-- Chamfered Royal-Blue Center Banner -->
    <polygon points="554,27 570,2 1254,2 1270,27 1254,52 570,52" fill="${BRAND_BLUE}"/>
    <text x="912" y="35" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" letter-spacing="0.2" fill="#FFFFFF">Deals In: Fertilizers, Pesticides and all kind of Seeds</text>

    <!-- Right Ornamental Flourish (Mirrored) -->
    <g transform="translate(1265, 10) scale(1.45)">
      <path d="M48 12 L40 9 L36 12 L40 15 Z" fill="${BRAND_BLUE}"/>
      <rect x="0" y="10.8" width="38" height="2.4" fill="${BRAND_BLUE}"/>
      <path d="M35 7 C30 3 25 6 22 9 L0 9 V10.6 H24 C28 10.6 31 8.5 35 7 Z" fill="${BRAND_BLUE}"/>
      <path d="M35 17 C30 21 25 18 22 15 L0 15 V13.4 H24 C28 13.4 31 15.5 35 17 Z" fill="${BRAND_BLUE}"/>
    </g>
  </g>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Crisp HD vector letterhead component rendered as a self-contained SVG image
 * with locked aspect ratio (`1344:340`) for browser preview, print, and PDF export.
 */
export function VectorLetterhead({
  businessName,
  ownerName,
  phone,
  email,
  address,
}: {
  businessName?: string | null;
  ownerName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}) {
  const src = buildVectorLetterheadDataUri({
    businessName,
    ownerName,
    phone,
    email,
    address,
  });

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={businessName || "REHMAN AGRO TRADERS"}
      width={1344}
      height={340}
      style={{
        width: "100%",
        height: "auto",
        display: "block",
        margin: "0 auto",
      }}
    />
  );
}

/**
 * Pixel-faithful A4 Quotation / Invoice sheet.
 * Tuned specifically for crisp rendering in Browser Preview, `window.print()`,
 * and `html2pdf.js` (`html2canvas`) — fits cleanly on a single A4 page with
 * centered cell baselines and zero text/border overlap.
 */
export const A4DocumentPreview = React.forwardRef<HTMLDivElement, A4DocumentPreviewProps>(
  function A4DocumentPreview(
    {
      title,
      refNumber,
      date,
      customerName,
      customerAddress,
      customerNtn,
      customerStrn,
      items,
      overallDiscountType,
      overallDiscountValue,
      otherTaxPercent,
      otherCharges,
      note,
      settings,
      signature,
      minRows = 10,
    },
    ref
  ) {
    const totals = calculateDocumentTotals({
      items,
      overall_discount_type: overallDiscountType,
      overall_discount_value: overallDiscountValue,
      other_tax_percent: otherTaxPercent,
      other_charges: otherCharges,
    });

    const blankRowCount = Math.max(0, minRows - items.length);

    return (
      <div
        ref={ref}
        className="a4-print-sheet"
        style={{
          fontFamily: '"Times New Roman", Times, Georgia, serif',
          backgroundColor: "#ffffff",
          color: "#000000",
          padding: "16px 20px",
          width: "100%",
          boxSizing: "border-box",
          lineHeight: 1.4,
        }}
      >
        {/* Header Letterhead Banner */}
        <div style={{ marginBottom: "8px", textAlign: "center" }}>
          {isDefaultVectorHeader(settings.header_image_url) ? (
            <VectorLetterhead
              businessName={settings.business_name}
              ownerName={settings.owner_name}
              phone={settings.phone}
              email={settings.email}
              address={settings.address}
            />
          ) : (
            /* Custom uploaded letterhead banner — preserve exact natural aspect ratio for html2canvas */
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={settings.header_image_url!}
              alt={settings.business_name}
              crossOrigin="anonymous"
              style={{
                width: "auto",
                height: "auto",
                maxWidth: "100%",
                maxHeight: "108px",
                display: "block",
                margin: "0 auto",
              }}
            />
          )}
        </div>

        {/* Ref# / NTN (left) and Date / STRN (right) */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            borderTop: "1.5px solid #000000",
            fontSize: "12.5px",
            marginBottom: "8px",
          }}
        >
          <tbody>
            <tr>
              <td style={{ paddingTop: "7px", verticalAlign: "top", textAlign: "left" }}>
                <div>
                  <strong>Ref #:</strong>{" "}
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {refNumber || "—"}
                  </span>
                </div>
                <div>
                  <strong>NTN #:</strong>{" "}
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {settings.ntn || "7310235"}
                  </span>
                </div>
              </td>
              <td style={{ paddingTop: "7px", verticalAlign: "top", textAlign: "right" }}>
                <div>
                  <strong>Date:</strong>{" "}
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatDateDisplay(date)}
                  </span>
                </div>
                {settings.strn && (
                  <div>
                    <strong>STRN #:</strong>{" "}
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>
                      {settings.strn}
                    </span>
                  </div>
                )}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Centered Bold Title with Clean Separate Underline (Zero Overlap in html2canvas) */}
        <div style={{ textAlign: "center", margin: "8px 0 12px" }}>
          <div style={{ display: "inline-block", textAlign: "center" }}>
            <div
              style={{
                fontSize: "15.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.4px",
                lineHeight: 1.35,
                padding: "0 4px",
              }}
            >
              {title || "QUOTATION"}
            </div>
            <div
              style={{
                height: "1.5px",
                backgroundColor: "#000000",
                marginTop: "5px",
                width: "100%",
              }}
            />
          </div>
        </div>

        {/* Billed To Box */}
        <div
          style={{
            border: "1px solid #000000",
            padding: "8px 10px 10px 10px",
            marginBottom: "10px",
            fontSize: "12px",
            lineHeight: 1.45,
          }}
        >
          <div
            style={{
              fontWeight: 700,
              textTransform: "uppercase",
              fontSize: "11px",
              marginBottom: "2px",
            }}
          >
            Billed To:
          </div>
          <div style={{ fontWeight: 700, fontSize: "13px" }}>
            {customerName || "Select or enter customer name"}
          </div>
          {customerAddress && <div>{customerAddress}</div>}
          {(customerNtn || customerStrn) && (
            <div style={{ marginTop: "2px", fontVariantNumeric: "tabular-nums" }}>
              {customerNtn && (
                <span>
                  <strong>NTN:</strong> {customerNtn}
                </span>
              )}
              {customerNtn && customerStrn && <span> &nbsp;|&nbsp; </span>}
              {customerStrn && (
                <span>
                  <strong>STRN:</strong> {customerStrn}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bordered Line Items Table (Minimum 10 rows, balanced padding for html2canvas) */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "11.5px",
            marginBottom: "12px",
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f3f4f6" }}>
              <th style={thStyle("center", "32px")}>No.</th>
              <th style={thStyle("left")}>Product</th>
              <th style={thStyle("center", "46px")}>UOM</th>
              <th style={thStyle("right", "42px")}>Qty</th>
              <th style={thStyle("right", "66px")}>Price</th>
              <th style={thStyle("right", "58px")}>Discount</th>
              <th style={thStyle("right", "46px")}>GST %</th>
              <th style={thStyle("right", "66px")}>GST Amt</th>
              <th style={thStyle("right", "78px")}>Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const calc = totals.lines[idx];
              const discountDisplay =
                calc && calc.line_discount > 0
                  ? item.discount_type === "percent"
                    ? `${formatNumber(calc.discount_value, 0)}%`
                    : formatNumber(calc.line_discount, 2)
                  : "—";

              return (
                <tr key={idx}>
                  <td style={tdStyle("center")}>{idx + 1}</td>
                  <td style={{ ...tdStyle("left"), wordBreak: "break-word" }}>
                    {item.name || "\u00A0"}
                  </td>
                  <td style={tdStyle("center")}>{item.uom || "—"}</td>
                  <td style={tdStyle("right")}>
                    {formatNumber(calc?.qty ?? 0, calc?.qty % 1 === 0 ? 0 : 2)}
                  </td>
                  <td style={tdStyle("right")}>{formatNumber(calc?.price ?? 0, 2)}</td>
                  <td style={tdStyle("right")}>{discountDisplay}</td>
                  <td style={tdStyle("right")}>{formatNumber(calc?.gst_percent ?? 0, 0)}%</td>
                  <td style={tdStyle("right")}>{formatNumber(calc?.line_gst ?? 0, 2)}</td>
                  <td style={{ ...tdStyle("right"), fontWeight: 700 }}>
                    {formatNumber(calc?.line_total ?? 0, 2)}
                  </td>
                </tr>
              );
            })}

            {Array.from({ length: blankRowCount }).map((_, idx) => (
              <tr key={`blank-${idx}`}>
                <td style={tdStyle("center")}>&nbsp;</td>
                <td style={tdStyle("left")}>&nbsp;</td>
                <td style={tdStyle("center")}>&nbsp;</td>
                <td style={tdStyle("right")}>&nbsp;</td>
                <td style={tdStyle("right")}>&nbsp;</td>
                <td style={tdStyle("right")}>&nbsp;</td>
                <td style={tdStyle("right")}>&nbsp;</td>
                <td style={tdStyle("right")}>&nbsp;</td>
                <td style={tdStyle("right")}>&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Footer Block: Note & Signature on Left, Totals on Right (table layout for rock-solid PDF alignment) */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: "6px",
          }}
        >
          <tbody>
            <tr>
              {/* Left: Note + Seller Signatures */}
              <td
                style={{
                  verticalAlign: "bottom",
                  paddingRight: "16px",
                  fontSize: "11.5px",
                  lineHeight: 1.4,
                }}
              >
                {note && note.trim() && (
                  <div style={{ marginBottom: "14px" }}>
                    <div style={{ fontWeight: 700, marginBottom: "2px" }}>Note:</div>
                    <div style={{ whiteSpace: "pre-line" }}>{note}</div>
                  </div>
                )}

                <div style={{ width: "205px", paddingTop: "4px" }}>
                  <div style={{ fontWeight: 700, marginBottom: "4px" }}>
                    Seller Signatures :
                  </div>
                  <div
                    style={{
                      height: "48px",
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "center",
                      paddingBottom: "3px",
                    }}
                  >
                    {signature?.image_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={signature.image_url}
                        alt={`${signature.label} signature`}
                        crossOrigin="anonymous"
                        style={{ maxHeight: "44px", maxWidth: "175px", objectFit: "contain" }}
                      />
                    ) : null}
                  </div>
                  <div
                    style={{
                      borderTop: "1px solid #000000",
                      paddingTop: "4px",
                      textAlign: "center",
                      fontSize: "11px",
                    }}
                  >
                    {signature?.label ? `${signature.label} — ` : ""}
                    {settings.business_name || "Rehman Agro Traders"}
                  </div>
                </div>
              </td>

              {/* Right: Totals Block with Double Bottom Border on GRAND TOTAL */}
              <td style={{ width: "255px", verticalAlign: "top", fontSize: "12px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <tbody>
                    <tr>
                      <td style={totalLabelStyle}>Sub Total:</td>
                      <td style={totalValueStyle}>{formatPKRCurrency(totals.sub_total)}</td>
                    </tr>
                    {totals.discount_total > 0 && (
                      <tr>
                        <td style={totalLabelStyle}>
                          Discount
                          {totals.overall_discount_amount > 0 &&
                          overallDiscountType === "percent"
                            ? ` (+${overallDiscountValue}%)`
                            : ""}
                          :
                        </td>
                        <td style={totalValueStyle}>
                          - {formatPKRCurrency(totals.discount_total)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td style={totalLabelStyle}>GST Total:</td>
                      <td style={totalValueStyle}>{formatPKRCurrency(totals.gst_total)}</td>
                    </tr>
                    {totals.other_tax_amount > 0 && (
                      <tr>
                        <td style={totalLabelStyle}>Other Tax ({otherTaxPercent}%):</td>
                        <td style={totalValueStyle}>
                          {formatPKRCurrency(totals.other_tax_amount)}
                        </td>
                      </tr>
                    )}
                    {totals.other_charges !== 0 && (
                      <tr>
                        <td style={totalLabelStyle}>Other Charges:</td>
                        <td style={totalValueStyle}>
                          {formatPKRCurrency(totals.other_charges)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td
                        style={{
                          padding: "5px 4px 9px 0",
                          fontWeight: 700,
                          fontSize: "13px",
                          borderTop: "1.5px solid #000000",
                          borderBottom: "4px double #000000",
                          verticalAlign: "middle",
                        }}
                      >
                        GRAND TOTAL:
                      </td>
                      <td
                        style={{
                          padding: "5px 0 9px 4px",
                          textAlign: "right",
                          fontWeight: 700,
                          fontSize: "13px",
                          fontVariantNumeric: "tabular-nums",
                          whiteSpace: "nowrap",
                          borderTop: "1.5px solid #000000",
                          borderBottom: "4px double #000000",
                          verticalAlign: "middle",
                        }}
                      >
                        {formatPKRCurrency(totals.grand_total)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }
);

function thStyle(
  textAlign: "left" | "center" | "right",
  width?: string
): React.CSSProperties {
  return {
    border: "1px solid #000000",
    padding: "4px 5px 8px 5px",
    textAlign,
    verticalAlign: "middle",
    fontWeight: 700,
    width,
    whiteSpace: "nowrap",
    lineHeight: 1.25,
  };
}

function tdStyle(textAlign: "left" | "center" | "right"): React.CSSProperties {
  return {
    border: "1px solid #000000",
    padding: "3px 5px 7px 5px",
    textAlign,
    verticalAlign: "middle",
    fontVariantNumeric: "tabular-nums",
    lineHeight: 1.3,
  };
}

const totalLabelStyle: React.CSSProperties = {
  padding: "3px 4px 4px 0",
  textAlign: "left",
  verticalAlign: "middle",
};

const totalValueStyle: React.CSSProperties = {
  padding: "3px 0 4px 4px",
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  verticalAlign: "middle",
};
