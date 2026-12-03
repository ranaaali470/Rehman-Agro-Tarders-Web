"use client";

import * as React from "react";
import {
  calculateDocumentTotals,
  type CalculationLineInput,
} from "@/lib/calculations";
import {
  buildQrPngDataUri,
  buildQrSvgDataUri,
  buildSlipVerifyUrl,
  getClientSiteOrigin,
  getServerSiteOrigin,
} from "@/lib/qr-svg";
import { formatNumber } from "@/lib/utils";
import type {
  BusinessSettings,
  DiscountType,
  DocumentType,
  Signature,
} from "@/types/database";

export interface A4PreviewLineItem extends CalculationLineInput {
  name: string;
  uom: string;
}

export interface A4DocumentPreviewProps {
  documentId?: string | null;
  documentType?: DocumentType;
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
const TABLE_BORDER = "#cbd5e1";

const noopSubscribe = () => () => {};
const getIsClient = () => true;
const getIsServer = () => false;

/**
 * Checks whether the built-in HD vector letterhead should be rendered.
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
 * Formats YYYY-MM-DD as crisp `03-Dec-2026` matching official corporate slip format.
 */
function formatSlipDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleDateString("en-GB", { month: "short" });
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Builds a 100% self-contained HD SVG data URL recreating the official
 * Rehman Agro Traders letterhead (`1344x356`).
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
  const displayBusiness = escapeXml(
    (businessName || "REHMAN AGRO TRADERS").trim().toUpperCase()
  );
  const displayOwner = escapeXml((ownerName || "Muhammad Yasir Arfat").trim());
  const displayPhone = escapeXml((phone || "0300-2324203").trim());
  const displayEmail = escapeXml((email || "yasirarfat0448@gmail.com").trim());
  const displayAddress = escapeXml(
    (address || "Kalar Wali, Tehsil Jatoi, District Muzaffargarh")
      .replace(/,\s*Pakistan$/i, "")
      .trim()
  );

  const rawNameLen = (businessName || "REHMAN AGRO TRADERS").trim().length;
  const titleScaleX = rawNameLen > 20 ? Math.max(0.65, (20 / rawNameLen) * 0.86) : 0.86;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1344" height="356" viewBox="0 0 1344 356">
  <rect width="1344" height="356" fill="#FFFFFF"/>

  <!-- ================= LEFT COLUMN: FFC, ENGRO, FATIMA & PROPRIETOR ================= -->
  <g transform="translate(8, 12) scale(1.16)">
    <polygon points="4,13 46,2 46,9 4,20" fill="${BRAND_BLUE}"/>
    <polygon points="4,23 46,12 46,19 4,30" fill="${BRAND_BLUE}"/>
    <polygon points="4,33 46,22 46,29 4,40" fill="${BRAND_BLUE}"/>
    <polygon points="4,43 46,32 46,39 4,49" fill="${BRAND_BLUE}"/>
    <polygon points="18,48 46,41 46,49 18,49" fill="${BRAND_BLUE}"/>
    <path d="M58 6 H96 V16 H87 V12 H72 V23 H84 V19 H91 V32 H84 V28 H72 V40 H78 V46 H58 V40 H63 V12 H58 Z" fill="none" stroke="${BRAND_BLUE}" stroke-width="3.2" stroke-linejoin="miter"/>
    <path d="M104 6 H142 V16 H133 V12 H118 V23 H130 V19 H137 V32 H130 V28 H118 V40 H124 V46 H104 V40 H109 V12 H104 Z" fill="none" stroke="${BRAND_BLUE}" stroke-width="3.2" stroke-linejoin="miter"/>
    <path d="M193 17 L186 19 C184 14 179 11 173 11 C164 11 159 17 159 26 C159 35 164 41 173 41 C180 41 185 38 187 32 L195 35 C191 44 183 48 172 48 C158 48 148 39 148 26 C148 13 158 4 172 4 C180 4 186 7 189 10 L191 6 H196 V17 Z" fill="none" stroke="${BRAND_BLUE}" stroke-width="3.2" stroke-linejoin="round"/>
  </g>

  <g transform="translate(10, 84)">
    <g transform="scale(1.22)">
      <path d="M30 2 C24 9 23 18 30 24 C37 18 36 9 30 2 Z" fill="${BRAND_BLUE}"/>
      <path d="M13 13 C18 11 25 16 28 24 C20 25 14 20 13 13 Z" fill="${BRAND_BLUE}"/>
      <path d="M47 13 C42 11 35 16 32 24 C40 25 46 20 47 13 Z" fill="${BRAND_BLUE}"/>
      <path d="M6 27 H25 V31 H12 V34 H22 V38 H12 V41 H25 V45 H6 Z" fill="${BRAND_BLUE}"/>
      <path d="M29 27 H35 L46 39 V27 H52 V45 H46 L35 33 V45 H29 Z" fill="${BRAND_BLUE}"/>
    </g>
    <text x="74" y="55" font-family="Arial, Helvetica, sans-serif" font-size="35" font-weight="800" letter-spacing="0.4" fill="${BRAND_BLUE}">ENGRO</text>
  </g>

  <g transform="translate(268, 52)">
    <g transform="scale(1.26)">
      <polygon points="18,3 25,21 11,17" fill="${BRAND_BLUE}"/>
      <polygon points="31,26 14,25 22,13" fill="${BRAND_BLUE_LIGHT}"/>
      <polygon points="5,26 16,13 21,28" fill="${BRAND_BLUE}"/>
      <circle cx="18" cy="20" r="3" fill="#0B265C"/>
    </g>
    <text x="54" y="36" font-family="Arial, Helvetica, sans-serif" font-size="40" font-weight="800" font-style="italic" letter-spacing="-0.6" fill="${BRAND_BLUE}">Fatima</text>
  </g>

  <text x="12" y="206" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="${BRAND_BLUE}">Prop:</text>
  <rect x="12" y="218" width="326" height="8.5" fill="${BRAND_BLUE}"/>
  <text x="12" y="258" font-family="Arial, Helvetica, sans-serif" font-size="27" font-weight="700" fill="${BRAND_BLUE}">${displayOwner}</text>
  <text x="12" y="294" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700" fill="${BRAND_BLUE}">${displayPhone}</text>
  <text x="12" y="330" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="600" fill="${BRAND_BLUE}">Email: ${displayEmail}</text>

  <!-- ================= RIGHT COLUMN: TITLE, DOUBLE RULES, ADDRESS & RIBBON ================= -->
  <rect x="524" y="48" width="776" height="4" fill="${BRAND_BLUE}"/>
  <rect x="524" y="58" width="776" height="2.5" fill="${BRAND_BLUE}"/>

  <g transform="translate(912, 138) scale(${titleScaleX.toFixed(3)}, 1.12)">
    <text x="0" y="0" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="70" font-weight="800" letter-spacing="1" fill="${BRAND_BLUE}">${displayBusiness}</text>
  </g>

  <rect x="524" y="158" width="776" height="2.5" fill="${BRAND_BLUE}"/>
  <rect x="524" y="167" width="776" height="4" fill="${BRAND_BLUE}"/>

  <text x="912" y="224" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="31" font-weight="600" letter-spacing="0.2" fill="${BRAND_BLUE}">${displayAddress}</text>

  <g transform="translate(0, 260)">
    <g transform="translate(484, 10) scale(1.48)">
      <path d="M2 12 L10 9 L14 12 L10 15 Z" fill="${BRAND_BLUE}"/>
      <rect x="12" y="10.8" width="38" height="2.4" fill="${BRAND_BLUE}"/>
      <path d="M15 7 C20 3 25 6 28 9 L50 9 V10.6 H26 C22 10.6 19 8.5 15 7 Z" fill="${BRAND_BLUE}"/>
      <path d="M15 17 C20 21 25 18 28 15 L50 15 V13.4 H26 C22 13.4 19 15.5 15 17 Z" fill="${BRAND_BLUE}"/>
    </g>

    <polygon points="554,28 570,2 1254,2 1270,28 1254,54 570,54" fill="${BRAND_BLUE}"/>
    <text x="912" y="36" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22.5" font-weight="700" letter-spacing="0.25" fill="#FFFFFF">Deals In: Fertilizers, Pesticides and all kind of Seeds</text>

    <g transform="translate(1264, 10) scale(1.48)">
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
 * Crisp HD vector letterhead component rendered as a self-contained SVG image.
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
      height={356}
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
 * Corporate-grade A4 Quotation / Invoice sheet.
 * Styled to match Rehman Agro Traders' official letterhead layout with crisp serif
 * typography, airy light-bordered table, attached right totals block with heavy
 * GRAND TOTAL rule, and a scannable bottom verification QR code linking directly
 * to the public online verification page (`/verify/[id]`).
 */
export const A4DocumentPreview = React.forwardRef<HTMLDivElement, A4DocumentPreviewProps>(
  function A4DocumentPreview(
    {
      documentId,
      documentType,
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

    const hasLineDiscounts = totals.lines.some((l) => l.line_discount > 0);
    const blankRowCount = Math.max(0, minRows - items.length);
    const totalColCount = hasLineDiscounts ? 9 : 8;

    const isClient = React.useSyncExternalStore(noopSubscribe, getIsClient, getIsServer);
    const siteOrigin = React.useSyncExternalStore(
      noopSubscribe,
      getClientSiteOrigin,
      getServerSiteOrigin
    );
    const verifyUrl = buildSlipVerifyUrl(siteOrigin, documentId, refNumber);
    const qrDataUri = isClient
      ? buildQrPngDataUri(verifyUrl)
      : buildQrSvgDataUri(verifyUrl);
    const verifyHost = siteOrigin.replace(/^https?:\/\//i, "");
    const slipLabel =
      documentType === "invoice"
        ? "INVOICE"
        : documentType === "quotation"
          ? "QUOTATION"
          : (title || "DOCUMENT").toUpperCase().includes("INVOICE")
            ? "INVOICE"
            : "QUOTATION";

    return (
      <div
        ref={ref}
        className="a4-print-sheet"
        style={{
          fontFamily: '"Times New Roman", Times, Georgia, serif',
          backgroundColor: "#ffffff",
          color: "#0f172a",
          padding: "20px 26px 22px 26px",
          width: "100%",
          boxSizing: "border-box",
          lineHeight: 1.4,
        }}
      >
        {/* Prominent Full-Width Letterhead Banner */}
        <div style={{ marginBottom: "18px", textAlign: "center" }}>
          {isDefaultVectorHeader(settings.header_image_url) ? (
            <VectorLetterhead
              businessName={settings.business_name}
              ownerName={settings.owner_name}
              phone={settings.phone}
              email={settings.email}
              address={settings.address}
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={settings.header_image_url!}
              alt={settings.business_name}
              crossOrigin="anonymous"
              style={{
                width: "auto",
                height: "auto",
                maxWidth: "100%",
                maxHeight: "145px",
                display: "block",
                margin: "0 auto",
              }}
            />
          )}
        </div>

        {/* Ref# & NTN# (Left) + Date & Optional STRN# (Right) with Clean Underlined Slots */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "14px",
            marginBottom: "14px",
            color: "#000000",
          }}
        >
          <tbody>
            <tr>
              <td style={{ verticalAlign: "top", textAlign: "left", width: "55%" }}>
                <table style={{ borderCollapse: "collapse" }}>
                  <tbody>
                    <tr>
                      <td
                        style={{
                          fontWeight: 700,
                          padding: "0 8px 6px 0",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Ref#
                      </td>
                      <td
                        style={{
                          minWidth: "155px",
                          fontWeight: 700,
                          padding: "0 6px 5px 4px",
                          borderBottom: "1px solid #475569",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {refNumber || "\u00A0"}
                      </td>
                    </tr>
                    <tr>
                      <td
                        style={{
                          fontWeight: 700,
                          padding: "7px 8px 4px 0",
                          whiteSpace: "nowrap",
                        }}
                      >
                        NTN#
                      </td>
                      <td
                        style={{
                          minWidth: "155px",
                          fontWeight: 700,
                          padding: "7px 6px 4px 4px",
                          borderBottom: "1px solid #475569",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {settings.ntn || "7310235"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>

              <td style={{ verticalAlign: "top", textAlign: "right", width: "45%" }}>
                <table style={{ borderCollapse: "collapse", marginLeft: "auto" }}>
                  <tbody>
                    <tr>
                      <td
                        style={{
                          fontWeight: 700,
                          padding: "0 8px 6px 0",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Date
                      </td>
                      <td
                        style={{
                          minWidth: "120px",
                          fontWeight: 700,
                          padding: "0 4px 5px 4px",
                          borderBottom: "1px solid #475569",
                          textAlign: "center",
                          fontVariantNumeric: "tabular-nums",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatSlipDate(date)}
                      </td>
                    </tr>
                    {settings.strn && (
                      <tr>
                        <td
                          style={{
                            fontWeight: 700,
                            padding: "7px 8px 4px 0",
                            whiteSpace: "nowrap",
                          }}
                        >
                          STRN#
                        </td>
                        <td
                          style={{
                            minWidth: "120px",
                            fontWeight: 700,
                            padding: "7px 4px 4px 4px",
                            borderBottom: "1px solid #475569",
                            textAlign: "center",
                            fontVariantNumeric: "tabular-nums",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {settings.strn}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Centered Document Title with Clean Separate Underline */}
        {title && title.trim() && (
          <div style={{ textAlign: "center", margin: "2px 0 12px" }}>
            <div style={{ display: "inline-block", textAlign: "center" }}>
              <div
                style={{
                  fontSize: "14.5px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  color: "#000000",
                  lineHeight: 1.3,
                  padding: "0 6px",
                }}
              >
                {title}
              </div>
              <div
                style={{
                  height: "1.5px",
                  backgroundColor: "#0f172a",
                  marginTop: "4px",
                  width: "100%",
                }}
              />
            </div>
          </div>
        )}

        {/* Refined Light-Bordered Billed To Card (NTN Left / STRN Right) */}
        <div
          style={{
            border: `1px solid ${TABLE_BORDER}`,
            padding: "11px 15px 12px 15px",
            marginBottom: "14px",
            color: "#000000",
            lineHeight: 1.45,
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: "12.5px",
              marginBottom: "4px",
              color: "#1e293b",
            }}
          >
            Billed To:
          </div>
          <div
            style={{
              fontWeight: 700,
              fontSize: "14px",
              textTransform: "uppercase",
              letterSpacing: "0.2px",
              color: "#000000",
            }}
          >
            {customerName || "SELECT OR ENTER CUSTOMER NAME"}
          </div>
          {customerAddress && (
            <div
              style={{
                fontSize: "12px",
                textTransform: "uppercase",
                color: "#1e293b",
                marginTop: "2px",
              }}
            >
              {customerAddress}
            </div>
          )}
          {(customerNtn || customerStrn) && (
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                marginTop: "5px",
                fontSize: "12px",
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      textAlign: "left",
                      padding: 0,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {customerNtn ? (
                      <>
                        <strong>NTN:</strong> {customerNtn}
                      </>
                    ) : null}
                  </td>
                  <td
                    style={{
                      textAlign: "right",
                      padding: 0,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {customerStrn ? (
                      <>
                        <strong>STRN:</strong> {customerStrn}
                      </>
                    ) : null}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>

        {/* Crisp Light-Bordered Items Table + Attached Right Totals Block */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "12px",
            marginBottom: "16px",
            color: "#000000",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f1f5f9" }}>
              <th style={thStyle("center", "38px")}>No.</th>
              <th style={thStyle("center")}>Product</th>
              <th style={thStyle("center", "50px")}>UOM</th>
              <th style={thStyle("center", "46px")}>Qty</th>
              <th style={thStyle("center", "72px")}>Price</th>
              {hasLineDiscounts && <th style={thStyle("center", "58px")}>Disc</th>}
              <th style={thStyle("center", "64px")}>
                GST
                <br />
                TAX %
              </th>
              <th style={thStyle("center", "84px")}>GST TAX Amt</th>
              <th style={thStyle("center", "94px")}>Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const calc = totals.lines[idx];
              const discountDisplay =
                calc && calc.line_discount > 0
                  ? item.discount_type === "percent"
                    ? `${formatNumber(calc.discount_value, 0)}%`
                    : formatNumber(calc.line_discount, 0)
                  : "—";

              const qtyNum = calc?.qty ?? 0;
              const priceNum = calc?.price ?? 0;

              return (
                <tr key={idx}>
                  <td style={tdStyle("center", false)}>{idx + 1}</td>
                  <td
                    style={{
                      ...tdStyle("left", true),
                      textTransform: "uppercase",
                      wordBreak: "break-word",
                      lineHeight: 1.35,
                    }}
                  >
                    {item.name || "\u00A0"}
                  </td>
                  <td style={tdStyle("center", true)}>{item.uom || "—"}</td>
                  <td style={tdStyle("center", true)}>
                    {formatNumber(qtyNum, qtyNum % 1 === 0 ? 0 : 2)}
                  </td>
                  <td style={tdStyle("center", true)}>
                    {formatNumber(priceNum, priceNum % 1 === 0 ? 0 : 2)}
                  </td>
                  {hasLineDiscounts && (
                    <td style={tdStyle("center", true)}>{discountDisplay}</td>
                  )}
                  <td style={tdStyle("center", true)}>
                    {formatNumber(calc?.gst_percent ?? 0, 0)}%
                  </td>
                  <td style={tdStyle("center", true)}>
                    {formatNumber(calc?.line_gst ?? 0, 2)}
                  </td>
                  <td style={tdStyle("right", true)}>
                    {formatNumber(calc?.line_total ?? 0, 2)}
                  </td>
                </tr>
              );
            })}

            {/* Numbered Blank Padding Rows (1..10) Matching Reference Slip */}
            {Array.from({ length: blankRowCount }).map((_, idx) => (
              <tr key={`blank-${idx}`}>
                <td style={tdStyle("center", false)}>{items.length + idx + 1}</td>
                <td style={tdStyle("left", false)}>&nbsp;</td>
                <td style={tdStyle("center", false)}>&nbsp;</td>
                <td style={tdStyle("center", false)}>&nbsp;</td>
                <td style={tdStyle("center", false)}>&nbsp;</td>
                {hasLineDiscounts && <td style={tdStyle("center", false)}>&nbsp;</td>}
                <td style={tdStyle("center", false)}>&nbsp;</td>
                <td style={tdStyle("center", false)}>&nbsp;</td>
                <td style={tdStyle("center", true)}>0</td>
              </tr>
            ))}

            {/* Attached Right-Aligned Totals Rows Directly Under the Table */}
            <tr>
              <td colSpan={totalColCount - 2} style={{ border: "none", padding: 0 }} />
              <td style={summaryLabelStyle}>Sub Total</td>
              <td style={summaryValueStyle}>{formatNumber(totals.sub_total, 2)}</td>
            </tr>

            {totals.discount_total > 0 && (
              <tr>
                <td colSpan={totalColCount - 2} style={{ border: "none", padding: 0 }} />
                <td style={summaryLabelStyle}>
                  Discount
                  {totals.overall_discount_amount > 0 &&
                  overallDiscountType === "percent"
                    ? ` (${overallDiscountValue}%)`
                    : ""}
                </td>
                <td style={summaryValueStyle}>
                  - {formatNumber(totals.discount_total, 2)}
                </td>
              </tr>
            )}

            <tr>
              <td colSpan={totalColCount - 2} style={{ border: "none", padding: 0 }} />
              <td style={summaryLabelStyle}>Total GST Tax</td>
              <td style={summaryValueStyle}>{formatNumber(totals.gst_total, 2)}</td>
            </tr>

            {totals.other_tax_amount > 0 && (
              <tr>
                <td colSpan={totalColCount - 2} style={{ border: "none", padding: 0 }} />
                <td style={summaryLabelStyle}>Other Tax ({otherTaxPercent}%)</td>
                <td style={summaryValueStyle}>
                  {formatNumber(totals.other_tax_amount, 2)}
                </td>
              </tr>
            )}

            {totals.other_charges !== 0 && (
              <tr>
                <td colSpan={totalColCount - 2} style={{ border: "none", padding: 0 }} />
                <td style={summaryLabelStyle}>Other Charges</td>
                <td style={summaryValueStyle}>
                  {formatNumber(totals.other_charges, 2)}
                </td>
              </tr>
            )}

            <tr>
              <td colSpan={totalColCount - 2} style={{ border: "none", padding: 0 }} />
              <td style={grandLabelStyle}>
                GRAND
                <br />
                TOTAL
              </td>
              <td style={grandValueStyle}>{formatNumber(totals.grand_total, 2)}</td>
            </tr>
          </tbody>
        </table>

        {/* Footer Block: Note & Seller Signature (Left) + Scannable Verification QR Code (Right) */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: "6px",
          }}
        >
          <tbody>
            <tr>
              {/* Left: Note & Seller Signatures */}
              <td
                style={{
                  verticalAlign: "bottom",
                  paddingRight: "18px",
                  fontSize: "11.5px",
                  lineHeight: 1.45,
                  color: "#0f172a",
                }}
              >
                {note && note.trim() && (
                  <div style={{ marginBottom: "14px" }}>
                    <div style={{ fontWeight: 700, marginBottom: "2px" }}>Note:</div>
                    <div style={{ whiteSpace: "pre-line", color: "#334155" }}>{note}</div>
                  </div>
                )}

                <div style={{ width: "210px", paddingTop: "2px" }}>
                  <div style={{ fontWeight: 700, marginBottom: "4px", color: "#000000" }}>
                    Seller Signatures :
                  </div>
                  <div
                    style={{
                      height: "44px",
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
                        style={{
                          maxHeight: "40px",
                          maxWidth: "175px",
                          width: "auto",
                          height: "auto",
                        }}
                      />
                    ) : null}
                  </div>
                  <div
                    style={{
                      borderTop: "1px solid #334155",
                      paddingTop: "4px",
                      textAlign: "center",
                      fontSize: "11px",
                      color: "#1e293b",
                    }}
                  >
                    {signature?.label ? `${signature.label} — ` : ""}
                    {settings.business_name || "Rehman Agro Traders"}
                  </div>
                </div>
              </td>

              {/* Right: Official Verification QR Code Box */}
              <td
                style={{
                  width: "265px",
                  verticalAlign: "bottom",
                  textAlign: "right",
                }}
              >
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Open verification page: ${verifyUrl}`}
                  style={{
                    display: "inline-block",
                    border: `1px solid ${TABLE_BORDER}`,
                    borderRadius: "6px",
                    backgroundColor: "#ffffff",
                    padding: "7px 9px",
                    textDecoration: "none",
                    color: "inherit",
                  }}
                >
                  <table style={{ borderCollapse: "collapse" }}>
                    <tbody>
                      <tr>
                        <td
                          style={{
                            verticalAlign: "middle",
                            textAlign: "right",
                            paddingRight: "10px",
                            fontFamily: "Arial, Helvetica, sans-serif",
                            lineHeight: 1.35,
                          }}
                        >
                          <div
                            style={{
                              fontSize: "9.5px",
                              fontWeight: 700,
                              color: BRAND_BLUE,
                              letterSpacing: "0.4px",
                              textTransform: "uppercase",
                            }}
                          >
                            Scan to Verify {slipLabel}
                          </div>
                          <div
                            style={{
                              fontSize: "8.5px",
                              color: "#475569",
                              marginTop: "2px",
                            }}
                          >
                            Official online slip
                          </div>
                          <div
                            style={{
                              fontSize: "9px",
                              fontWeight: 700,
                              color: "#0f172a",
                              marginTop: "3px",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {refNumber || "Pending Ref"}
                          </div>
                          <div
                            style={{
                              fontSize: "7.5px",
                              color: "#64748b",
                              marginTop: "2px",
                              maxWidth: "145px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {verifyHost}
                          </div>
                        </td>
                        <td style={{ verticalAlign: "middle", padding: 0 }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={qrDataUri}
                            alt={`QR code to verify ${refNumber || slipLabel}`}
                            width={84}
                            height={84}
                            style={{
                              width: "84px",
                              height: "84px",
                              display: "block",
                              backgroundColor: "#ffffff",
                            }}
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </a>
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
    border: `1px solid ${TABLE_BORDER}`,
    padding: "8px 6px 10px 6px",
    textAlign,
    verticalAlign: "middle",
    fontWeight: 700,
    fontSize: "12px",
    color: "#0f172a",
    width,
    lineHeight: 1.25,
  };
}

function tdStyle(
  textAlign: "left" | "center" | "right",
  bold: boolean
): React.CSSProperties {
  return {
    border: `1px solid ${TABLE_BORDER}`,
    padding: "6px 7px 8px 7px",
    textAlign,
    verticalAlign: "middle",
    fontWeight: bold ? 700 : 400,
    fontSize: "11.5px",
    fontVariantNumeric: "tabular-nums",
    lineHeight: 1.3,
    color: "#000000",
  };
}

const summaryLabelStyle: React.CSSProperties = {
  border: `1px solid ${TABLE_BORDER}`,
  padding: "6px 8px 8px 8px",
  textAlign: "center",
  verticalAlign: "middle",
  fontWeight: 700,
  fontSize: "12px",
  color: "#000000",
  whiteSpace: "nowrap",
};

const summaryValueStyle: React.CSSProperties = {
  border: `1px solid ${TABLE_BORDER}`,
  padding: "6px 9px 8px 8px",
  textAlign: "right",
  verticalAlign: "middle",
  fontWeight: 700,
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  color: "#000000",
};

const grandLabelStyle: React.CSSProperties = {
  borderLeft: `1px solid ${TABLE_BORDER}`,
  borderRight: `1px solid ${TABLE_BORDER}`,
  borderTop: "2px solid #000000",
  borderBottom: "2px solid #000000",
  padding: "8px 8px 10px 8px",
  textAlign: "center",
  verticalAlign: "middle",
  fontWeight: 700,
  fontSize: "13px",
  lineHeight: 1.25,
  color: "#000000",
};

const grandValueStyle: React.CSSProperties = {
  borderLeft: `1px solid ${TABLE_BORDER}`,
  borderRight: `1px solid ${TABLE_BORDER}`,
  borderTop: "2px solid #000000",
  borderBottom: "2px solid #000000",
  padding: "8px 9px 10px 8px",
  textAlign: "right",
  verticalAlign: "middle",
  fontWeight: 700,
  fontSize: "13.5px",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  color: "#000000",
};
