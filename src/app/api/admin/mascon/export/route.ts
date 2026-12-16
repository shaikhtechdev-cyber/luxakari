import type { NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin";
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
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  await connectToDatabase();
  const rows = await MasconLead.find(buildMasconFilter(request.nextUrl.searchParams)).sort({ createdAt: -1 }).limit(20000).lean();

  const header = [
    "Received", "Full name", "Email", "WhatsApp / Contact", "Country", "City",
    "Family members", "Umrah timing", "Travelling with family", "Interested in", "Lucky draw",
    "Info accurate", "Agreed T&Cs", "Agreed to contact",
  ];
  const lines = rows.map((r) =>
    [
      new Date(r.createdAt).toISOString(),
      r.name, r.email, r.phone, r.country, r.city,
      r.familySize, r.umrahTiming, r.withFamily, r.bedrooms || "Not asked", yes(r.luckyDraw),
      yes(r.consentAccurate), yes(r.consentTerms), yes(r.consentContact),
    ]
      .map(cell)
      .join(","),
  );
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
