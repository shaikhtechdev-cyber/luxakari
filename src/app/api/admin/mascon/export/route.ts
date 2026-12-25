import type { NextRequest } from "next/server";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { REGION_LABEL } from "@/lib/rbac";
import { buildMasconFilter } from "@/lib/mascon-filter";
import { connectToDatabase } from "@/lib/mongodb";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection from public form input.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const yes = (b: boolean) => (b ? "Yes" : "No");

/** GET /api/admin/mascon/export: CSV of MASCON 2026 leads matching the current filters. */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi("leads.export");
  if ("response" in auth) return auth.response;

  await connectToDatabase();
  const filter = { $and: [leadScope(auth.access), buildMasconFilter(request.nextUrl.searchParams)] };
  const rows = await MasconLead.find(filter).sort({ createdAt: -1 }).limit(20000).lean();

  const header = [
    "Received", "Full name", "Email", "WhatsApp / Contact", "Country", "City",
    "Travelling for Umrah with", "Family members", "Umrah timing", "Travelling with family", "Interested in", "Lucky draw",
    "Info accurate", "Agreed T&Cs", "Agreed to contact", "Region", "Assigned to", "Comments", "Latest comment",
  ];
  const lines = rows.map((r) => {
    const last = r.comments?.[r.comments.length - 1];
    return [
      new Date(r.createdAt).toISOString(),
      r.name, r.email, r.phone, r.country, r.city,
      r.travelWith || "", r.familySize || "", r.umrahTiming, r.withFamily, r.bedrooms || "Not asked", yes(r.luckyDraw),
      yes(r.consentAccurate), yes(r.consentTerms), yes(r.consentContact),
      r.region ? REGION_LABEL[r.region] : "Unassigned", r.assignedTo?.name ?? "",
      r.comments?.length ?? 0, last ? `${last.byName}: ${last.text}` : "",
    ]
      .map(cell)
      .join(",");
  });
  const csv = "﻿" + [header.map(cell).join(","), ...lines].join("\r\n");
  const date = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="luxakari-mascon-2026-leads-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
