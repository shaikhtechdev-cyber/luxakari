import { NextResponse, type NextRequest } from "next/server";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { emailConfigured } from "@/lib/email";
import { buildMasconFilter } from "@/lib/mascon-filter";
import { connectToDatabase } from "@/lib/mongodb";
import { can } from "@/lib/rbac";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

/** GET /api/admin/mascon?q=&country=&timing=&bedrooms=&region=&assigned=&page= (only leads the viewer may see) */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi("leads.view");
  if ("response" in auth) return auth.response;
  const { access } = auth;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const scope = leadScope(access);
  const filter = { $and: [scope, buildMasconFilter(params)] };

  await connectToDatabase();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [items, total, all, today, countries, soon, unassigned] = await Promise.all([
    MasconLead.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
    MasconLead.countDocuments(filter),
    MasconLead.countDocuments(scope),
    MasconLead.countDocuments({ ...scope, createdAt: { $gte: dayAgo } }),
    MasconLead.distinct("country", scope),
    MasconLead.countDocuments({ ...scope, umrahTiming: "Within the next 3 months" }),
    // Super Admin: leads with no region yet. Region staff: their region's leads with nobody assigned.
    MasconLead.countDocuments(access.region ? { region: access.region, assignedTo: null } : { region: null }),
  ]);

  return NextResponse.json({
    items,
    total,
    page,
    pageSize: PAGE_SIZE,
    stats: { all, today, soon, countries: countries.length, unassigned },
    countries: (countries as string[]).sort(),
    viewer: {
      userid: access.userid,
      role: access.role,
      region: access.region,
      viewAll: access.viewAll,
      can: {
        comment: can(access, "leads.comment"),
        assignRegion: can(access, "leads.assignRegion"),
        assignPerson: can(access, "leads.assignPerson"),
        export: can(access, "leads.export"),
        delete: can(access, "leads.delete"),
      },
      emailConfigured: emailConfigured(),
    },
  });
}
