"use client";

import { formatPKRCurrency } from "./calculations";

/**
 * Generates clean `{Title}_{Ref}.pdf` filename matching requirements.
 */
export function buildDocumentFilename(title: string, refNumber: string): string {
  const sanitize = (str: string) =>
    str
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]+/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 80);

  const safeTitle = sanitize(title || "Document");
  const safeRef = sanitize(refNumber || "REF");
  return `${safeTitle}_${safeRef}.pdf`;
}

/**
 * Wait until all <img> tags inside the capture root finish loading so Header.png
 * and signature images never render blank or clipped in the exported PDF.
 */
async function waitForImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      if (!(img.complete && img.naturalWidth > 0)) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          setTimeout(done, 2500);
        });
      }
      if (typeof img.decode === "function") {
        await img.decode().catch(() => {});
      }
    })
  );
}

/**
 * Converts any `data:image/svg+xml` <img> elements inside the cloned capture DOM
 * into crisp high-DPI raster PNG `data:image/png;base64,...` images before html2canvas runs.
 * This guarantees SVG letterheads and QR codes NEVER render blank in exported PDFs.
 */
async function rasterizeSvgDataImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute("src") || "";
      if (!src.startsWith("data:image/svg+xml")) return;
      try {
        const w = Math.max(img.naturalWidth || img.width || 300, 1);
        const h = Math.max(img.naturalHeight || img.height || 300, 1);
        const scale = w < 400 ? 3 : 2;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngSrc = canvas.toDataURL("image/png");
        img.src = pngSrc;
        if (typeof img.decode === "function") {
          await img.decode().catch(() => {});
        }
      } catch {
        // Keep original src if rasterization fails
      }
    })
  );
}

/**
 * Renders the A4 preview DOM element into a pixel-faithful PDF Blob using html2pdf.js.
 * Clones into a clean scroll-zeroed offscreen wrapper (`scrollX: 0, scrollY: 0`) so
 * scrolling down the builder page NEVER clips the Header banner at the top of the PDF!
 */
export async function generateDocumentPdfBlob(
  element: HTMLElement,
  filename: string
): Promise<Blob> {
  const html2pdfModule = await import("html2pdf.js");
  const html2pdf = html2pdfModule.default;

  // Create a clean top-of-document capture wrapper unaffected by page scroll
  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "0";
  wrapper.style.top = "0";
  wrapper.style.width = "760px";
  wrapper.style.backgroundColor = "#ffffff";
  wrapper.style.zIndex = "-9999";
  wrapper.style.pointerEvents = "none";
  wrapper.style.opacity = "1";

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = "760px";
  clone.style.margin = "0";
  clone.style.border = "none";
  clone.style.boxShadow = "none";
  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    await waitForImages(clone);
    await rasterizeSvgDataImages(clone);
    // Allow layout pass after images are confirmed decoded
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const blob: Blob = await html2pdf()
      .set({
        margin: [5, 5, 5, 5] as [number, number, number, number],
        filename,
        image: { type: "png" as const, quality: 1 },
        html2canvas: {
          scale: 2.5,
          useCORS: true,
          allowTaint: false,
          backgroundColor: "#ffffff",
          logging: false,
          scrollX: 0,
          scrollY: 0,
          x: 0,
          y: 0,
          width: 760,
          height: clone.scrollHeight,
          windowWidth: 760,
          windowHeight: clone.scrollHeight,
        },
        jsPDF: {
          unit: "mm" as const,
          format: "a4" as const,
          orientation: "portrait" as const,
        },
      })
      .from(clone)
      .outputPdf("blob");

    return blob;
  } finally {
    if (wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
}

/**
 * Downloads the A4 preview element directly as `{Title}_{Ref}.pdf`.
 */
export async function downloadDocumentPdf(
  element: HTMLElement,
  title: string,
  refNumber: string
): Promise<string> {
  const filename = buildDocumentFilename(title, refNumber);
  const blob = await generateDocumentPdfBlob(element, filename);
  triggerBlobDownload(blob, filename);
  return filename;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Triggers native browser printing (styled by `@media print` in globals.css).
 */
export function printDocument() {
  window.print();
}

export interface WhatsAppShareParams {
  element: HTMLElement;
  title: string;
  refNumber: string;
  customerName: string;
  customerPhone?: string | null;
  grandTotal: number;
  type: "quotation" | "invoice";
}

function normalizeWhatsAppPhone(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length >= 10) {
    return `92${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Shares the generated PDF via Web Share API (mobile/supported browsers),
 * falling back cleanly to downloading the PDF and opening a pre-filled WhatsApp wa.me link.
 */
export async function shareDocumentViaWhatsApp(
  params: WhatsAppShareParams
): Promise<{ mode: "web-share" | "fallback"; filename: string }> {
  const filename = buildDocumentFilename(params.title, params.refNumber);
  const label = params.type === "invoice" ? "Invoice" : "Quotation";
  const shareText = [
    `Assalam-o-Alaikum,`,
    `Please find attached ${label} from *Rehman Agro Traders*.`,
    `*Ref#:* ${params.refNumber}`,
    `*Customer:* ${params.customerName}`,
    `*Grand Total:* ${formatPKRCurrency(params.grandTotal)}`,
    ``,
    `Rehman Agro Traders — Kalar Wali, Tehsil Jatoi, Muzaffargarh`,
  ].join("\n");

  const blob = await generateDocumentPdfBlob(params.element, filename);
  const pdfFile = new File([blob], filename, { type: "application/pdf" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    try {
      if (navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title: `${params.title} (${params.refNumber})`,
          text: shareText,
          files: [pdfFile],
        });
        return { mode: "web-share", filename };
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw err;
      }
    }
  }

  triggerBlobDownload(blob, filename);
  const phone = normalizeWhatsAppPhone(params.customerPhone);
  const waUrl = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(shareText)}`
    : `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");

  return { mode: "fallback", filename };
}
