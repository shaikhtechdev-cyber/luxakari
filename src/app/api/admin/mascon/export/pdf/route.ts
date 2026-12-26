import type { NextRequest } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { REGION_LABEL } from "@/lib/rbac";
import { buildMasconFilter } from "@/lib/mascon-filter";
import { connectToDatabase } from "@/lib/mongodb";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Brand colours as RGB.
const MAROON: [number, number, number] = [58, 10, 18];
const ROSEGOLD: [number, number, number] = [201, 138, 107];
const INK: [number, number, number] = [74, 42, 34];
const STRIPE: [number, number, number] = [251, 247, 242];

/**
 * The built-in PDF fonts only cover Western European characters. Swap the usual
 * typographic ones for plain equivalents and mark anything else (e.g. Arabic script) with "?".
 */
function pdfText(v: unknown): string {
  return String(v ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");
}

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** GET /api/admin/mascon/export/pdf: PDF of MASCON 2026 leads matching the current filters. */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi("leads.export");
  if ("response" in auth) return auth.response;

  await connectToDatabase();
  const filter = { $and: [leadScope(auth.access), buildMasconFilter(request.nextUrl.searchParams)] };
  const rows = await MasconLead.find(filter).sort({ createdAt: -1 }).limit(5000).lean();
  const filtered = Array.from(request.nextUrl.searchParams.values()).some(Boolean);

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const now = new Date();

  // Title block (first page).
  doc.setFillColor(...MAROON);
  doc.rect(0, 0, pageW, 22, "F");
  doc.setTextColor(...ROSEGOLD);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setCharSpace(1.5);
  doc.text("LUXAKARI HOSPITALITY GROUP", 12, 9);
  doc.setCharSpace(0);
  doc.setTextColor(244, 237, 228);
  doc.setFontSize(15);
  doc.text("MASCON 2026 Lucky Draw - Leads", 12, 17);
  doc.setFontSize(9);
  doc.text(
    pdfText(`${rows.length} lead${rows.length === 1 ? "" : "s"}${filtered ? " (filtered)" : ""}  -  ${day(now)}  -  ${auth.access.name}`),
    pageW - 12,
    17,
    { align: "right" },
  );

  autoTable(doc, {
    startY: 28,
    margin: { left: 8, right: 8, bottom: 14 },
    head: [[
      "#", "Received", "Name", "Email", "WhatsApp", "Country / City", "Travelling with",
      "Umrah timing", "With family", "Interested in", "Region", "Assigned to", "Latest comment",
    ]],
    body: rows.map((r, i) => {
      const last = r.comments?.[r.comments.length - 1];
      return [
        String(i + 1),
        day(new Date(r.createdAt)),
        r.name,
        r.email,
        r.phone,
        [r.city, r.country].filter(Boolean).join(", "),
        r.travelWith || (r.familySize ? `${r.familySize} (family size)` : "-"),
        r.umrahTiming,
        r.withFamily,
        r.bedrooms || "Not asked",
        r.region ? REGION_LABEL[r.region] : "Unassigned",
        r.assignedTo?.name ?? "-",
        last ? `${last.byName}: ${last.text}` : "-",
      ].map(pdfText);
    }),
    theme: "grid",
    styles: { font: "helvetica", fontSize: 7, cellPadding: 1.6, textColor: INK, lineColor: [232, 221, 210], lineWidth: 0.1, overflow: "linebreak", valign: "top" },
    headStyles: { fillColor: MAROON, textColor: [244, 237, 228], fontStyle: "bold", fontSize: 7 },
    alternateRowStyles: { fillColor: STRIPE },
    columnStyles: {
      0: { cellWidth: 7, halign: "right" },
      1: { cellWidth: 17 },
      2: { cellWidth: 26, fontStyle: "bold", textColor: MAROON },
      3: { cellWidth: 36 },
      4: { cellWidth: 24 },
      5: { cellWidth: 24 },
      6: { cellWidth: 18 },
      7: { cellWidth: 20 },
      8: { cellWidth: 14 },
      9: { cellWidth: 19 },
      10: { cellWidth: 18 },
      11: { cellWidth: 18 },
      12: { cellWidth: "auto" },
    },
    didDrawPage: () => {
      doc.setFontSize(7);
      doc.setTextColor(138, 122, 112);
      doc.text("Confidential - Luxakari internal use only", 8, pageH - 6);
      doc.text(`Page ${doc.getCurrentPageInfo().pageNumber}`, pageW - 8, pageH - 6, { align: "right" });
    },
  });

  if (!rows.length) {
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text("No leads match these filters.", 12, 44);
  }

  const pdf = Buffer.from(doc.output("arraybuffer"));
  const date = now.toISOString().slice(0, 10);
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="luxakari-mascon-2026-leads-${date}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
