import QRCode from "qrcode";

function isLocalhostOrigin(value: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(value.trim());
}

/**
 * Resolves the server-side origin for SSR (never touches `window`).
 */
export function getServerSiteOrigin(): string {
  const envUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // ignore invalid URL
    }
  }
  return "http://localhost:3000";
}

/**
 * Resolves the active public origin in the browser for QR slip verification links.
 * Priority:
 *  1. Active browser `window.location.origin` whenever it is a real public domain
 *     (guarantees Cloudflare Workers / custom domains ALWAYS match the live site!).
 *  2. Configured `NEXT_PUBLIC_SITE_URL` if it is a valid non-localhost URL
 *     (useful when previewing locally while wanting QR codes to open production).
 *  3. Active browser origin fallback (`http://localhost:3000`).
 */
export function getClientSiteOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    const browserOrigin = window.location.origin.replace(/\/+$/, "");
    if (!isLocalhostOrigin(browserOrigin)) {
      return browserOrigin;
    }
  }

  const envUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (envUrl && !isLocalhostOrigin(envUrl)) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // ignore invalid URL
    }
  }

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}

/**
 * Builds the canonical public verification URL embedded in the A4 slip QR code.
 * Uses the immutable document UUID once saved, or falls back to refNumber for unsaved previews.
 */
export function buildSlipVerifyUrl(
  origin: string,
  documentId?: string | null,
  refNumber?: string | null
): string {
  const cleanOrigin = (origin || "http://localhost:3000").replace(/\/+$/, "");
  const key = (documentId && documentId.trim()) || (refNumber && refNumber.trim()) || "";
  if (!key) return cleanOrigin;
  return `${cleanOrigin}/verify/${encodeURIComponent(key)}`;
}

/**
 * Generates an ISO-compliant (4-module quiet zone, pure #000000 on #FFFFFF)
 * vector QR SVG data URI for SSR fallback.
 */
export function buildQrSvgDataUri(text: string): string {
  const value = text.trim() || "https://rehmanagro.pk";
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const margin = 4; // ISO/IEC 18004 standard 4-module quiet zone for instant mobile scanning
  const viewSize = size + margin * 2;

  let path = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        path += `M${col + margin},${row + margin}h1v1h-1z`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="240" height="240" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="#FFFFFF"/><path d="${path}" fill="#000000"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const pngCache = new Map<string, string>();

/**
 * Synchronously renders a razor-sharp raster PNG (`data:image/png;base64,...`) QR code
 * on an offscreen HTML5 Canvas with a 4-module white quiet zone and pure black modules.
 * Raster PNGs render with 100% reliability in html2canvas PDF exports, print, and all browsers.
 */
export function buildQrPngDataUri(text: string): string {
  const value = text.trim() || "https://rehmanagro.pk";
  const cached = pngCache.get(value);
  if (cached) return cached;

  if (typeof document === "undefined") {
    return buildQrSvgDataUri(value);
  }

  try {
    const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const margin = 4;
    const totalModules = size + margin * 2;
    const modulePx = 8; // ~264–320px crisp retina PNG
    const canvasSize = totalModules * modulePx;

    const canvas = document.createElement("canvas");
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return buildQrSvgDataUri(value);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    ctx.fillStyle = "#000000";
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (data[row * size + col]) {
          ctx.fillRect(
            (col + margin) * modulePx,
            (row + margin) * modulePx,
            modulePx,
            modulePx
          );
        }
      }
    }

    const pngUri = canvas.toDataURL("image/png");
    if (pngCache.size > 60) pngCache.clear();
    pngCache.set(value, pngUri);
    return pngUri;
  } catch {
    return buildQrSvgDataUri(value);
  }
}
