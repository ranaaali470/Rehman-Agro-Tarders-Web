import QRCode from "qrcode";

/**
 * Resolves the public origin for slip verification QR links.
 * Prefers configured `NEXT_PUBLIC_SITE_URL` when non-localhost, falling back
 * to the active browser origin so deployed Cloudflare Workers links always match.
 */
export function resolvePublicSiteOrigin(): string {
  const envUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (envUrl && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(envUrl)) {
    return envUrl;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return envUrl || "https://rehman-agro-tarders-web.workers.dev";
}

/**
 * Builds the canonical public verification URL for a quotation or invoice slip.
 */
export function buildVerifySlipUrl(
  documentId?: string | null,
  refNumber?: string | null
): string {
  const origin = resolvePublicSiteOrigin();
  const key = (documentId && documentId.trim()) || (refNumber && refNumber.trim()) || "";
  if (!key) return origin;
  return `${origin}/verify/${encodeURIComponent(key)}`;
}

/**
 * Synchronously generates a crisp vector QR code as a `data:image/svg+xml` URI.
 * Zero async loading flicker, 100% razor-sharp in browser preview, print, and html2canvas PDF.
 */
export function buildQrCodeDataUri(text: string): string {
  const payload = text.trim() || "https://rehman-agro-tarders-web.workers.dev";
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const quietZone = 2;
  const total = count + quietZone * 2;

  const rects: string[] = [];
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (qr.modules.get(r, c)) {
        rects.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="240" height="240" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${rects.join("")}" fill="#0F172A"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
