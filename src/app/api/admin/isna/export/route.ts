import type { NextRequest } from "next/server";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { ISNA_PRIORITY_LABEL, ISNA_STAGE_LABEL } from "@/lib/isna";
import { buildIsnaFilter } from "@/lib/isna-filter";
import { connectToDatabase } from "@/lib/mongodb";
import { REGION_LABEL } from "@/lib/rbac";
import { IsnaLead } from "@/models/IsnaLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // no spreadsheet formulas
  return `"${s.replace(/"/g, '""')}"`;
}

/** GET /api/admin/isna/export: CSV of ISNA leads matching the current filters (same columns as the team sheet). */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi("leads.export");
  if ("response" in auth) return auth.response;

  await connectToDatabase();
  const filter = { $and: [leadScope(auth.access), buildIsnaFilter(request.nextUrl.searchParams)] };
  const rows = await IsnaLead.find(filter).sort({ event: 1, num: 1 }).limit(20000).lean();

  const header = [
    "Event", "#", "Stage", "Name", "Phone", "Email(s)", "Action Point", "Email Sent", "Needs contact details",
    "Location", "Type of Apartment", "Visitor Type", "Follow-up Owner", "Follow-up Feedback", "Detailed Notes",
    "Priority", "Referrer / Initial contact", "Region", "Assigned to", "Team notes", "Latest team note",
  ];
  const lines = rows.map((r) => {
    const last = r.comments?.[r.comments.length - 1];
    return [
      r.event, r.num, ISNA_STAGE_LABEL[r.stage], r.name, r.phone, [r.email, ...(r.altEmails ?? [])].filter(Boolean).join("; "),
      r.actionPoint, r.emailSent, r.needsContact ? "Yes" : "", r.location, r.apartmentType, r.visitorType, r.followUpOwner,
      r.feedback, r.notes, r.priority ? ISNA_PRIORITY_LABEL[r.priority] : "", r.referrer,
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
      "Content-Disposition": `attachment; filename="luxakari-isna-leads-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
