import QRCode from "qrcode";

/**
 * Resolves the public origin for QR slip verification links.
 * Uses NEXT_PUBLIC_SITE_URL when configured to a real public URL,
 * falling back to window.location.origin in the browser.
 */
export function getPublicSiteOrigin(): string {
  const envUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (envUrl && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(envUrl)) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // Fall through to browser origin
    }
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // ignore
    }
  }
  return "http://localhost:3000";
}

/**
 * Builds the public verification URL embedded in the A4 slip QR code.
 * Uses the immutable document UUID once saved, or falls back to refNumber for unsaved previews.
 */
export function buildSlipVerifyUrl(documentId?: string | null, refNumber?: string | null): string {
  const origin = getPublicSiteOrigin();
  const key = (documentId && documentId.trim()) || (refNumber && refNumber.trim()) || "";
  if (!key) return origin;
  return `${origin}/verify/${encodeURIComponent(key)}`;
}

/**
 * Synchronously generates a crisp vector QR code as a self-contained SVG data URI.
 * Zero async loading flicker, zero CORS issues, and infinite sharpness in print & html2pdf.js.
 */
export function buildQrSvgDataUri(text: string, darkColor = "#0f172a"): string {
  const value = text.trim() || "https://rehmanagro.pk";
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const margin = 2;
  const viewSize = size + margin * 2;

  let path = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        path += `M${col + margin},${row + margin}h1v1h-1z`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="160" height="160" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="#ffffff"/><path d="${path}" fill="${darkColor}"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
