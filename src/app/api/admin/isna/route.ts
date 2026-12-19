import { NextResponse, type NextRequest } from "next/server";
import { canEditLeadRegion, leadScope, requireAdminApi } from "@/lib/admin";
import { ISNA_HOT_STAGES, ISNA_STAGES, ISNA_TEXT_FIELDS, isIsnaEvent, isIsnaPriority, isIsnaStage } from "@/lib/isna";
import { buildIsnaFilter } from "@/lib/isna-filter";
import { connectToDatabase } from "@/lib/mongodb";
import { can, isRegion, type Region } from "@/lib/rbac";
import { IsnaLead } from "@/models/IsnaLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

/** GET /api/admin/isna?q=&event=&stage=&priority=&owner=&region=&assigned=&missing=&page= */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi("leads.view");
  if ("response" in auth) return auth.response;
  const { access } = auth;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const scope = leadScope(access);
  const filter = { $and: [scope, buildIsnaFilter(params)] };

  await connectToDatabase();
  const [items, total, all, high, hot, missing, unassigned, byStage, owners] = await Promise.all([
    IsnaLead.find(filter).sort({ event: 1, num: 1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
    IsnaLead.countDocuments(filter),
    IsnaLead.countDocuments(scope),
    IsnaLead.countDocuments({ ...scope, priority: "high" }),
    IsnaLead.countDocuments({ ...scope, stage: { $in: ISNA_HOT_STAGES } }),
    IsnaLead.countDocuments({ $and: [scope, { $or: [{ needsContact: true }, { email: "" }, { phone: "" }] }] }),
    // Super Admin: leads with no region yet. Region staff: their region's leads with nobody assigned.
    IsnaLead.countDocuments(access.region ? { region: access.region, assignedTo: null } : { region: null }),
    IsnaLead.aggregate<{ _id: string; n: number }>([{ $match: scope }, { $group: { _id: "$stage", n: { $sum: 1 } } }]),
    IsnaLead.distinct("followUpOwner", scope),
  ]);

  const stageCount = Object.fromEntries(ISNA_STAGES.map((s) => [s, 0]));
  for (const r of byStage) stageCount[r._id] = r.n;

  return NextResponse.json({
    items,
    total,
    page,
    pageSize: PAGE_SIZE,
    stats: { all, high, hot, missing, unassigned, byStage: stageCount },
    owners: (owners as string[]).filter(Boolean).sort(),
    viewer: {
      userid: access.userid,
      role: access.role,
      region: access.region,
      viewAll: access.viewAll,
      can: {
        comment: can(access, "leads.comment"),
        edit: can(access, "leads.edit"),
        create: can(access, "leads.create"),
        assignRegion: can(access, "leads.assignRegion"),
        assignPerson: can(access, "leads.assignPerson"),
        export: can(access, "leads.export"),
        delete: can(access, "leads.delete"),
      },
    },
  });
}

/** POST: add a lead by hand (e.g. met at the ISNA stand). Region staff add to their own region. */
export async function POST(request: Request) {
  const auth = await requireAdminApi("leads.create");
  if ("response" in auth) return auth.response;
  const { access } = auth;

  const body = await request.json().catch(() => ({}));
  const doc: Record<string, unknown> = {};
  for (const [field, max] of Object.entries(ISNA_TEXT_FIELDS)) {
    doc[field] = String(body[field] ?? "").trim().slice(0, max);
  }
  if (!doc.name) return NextResponse.json({ error: "Enter a name." }, { status: 400 });
  if (!doc.phone && !doc.email) return NextResponse.json({ error: "Enter a phone number or an email." }, { status: 400 });

  const event = isIsnaEvent(body.event) ? body.event : "ISNA 2027";
  const region: Region | null = access.role === "super_admin" ? (isRegion(body.region) ? body.region : null) : access.region;
  if (!canEditLeadRegion(access, region) && access.role !== "super_admin") {
    return NextResponse.json({ error: "You can only add leads to your own region." }, { status: 403 });
  }

  await connectToDatabase();
  // Next row number for this event; retry once if two people add at the same moment.
  for (let attempt = 0; attempt < 3; attempt++) {
    const last = await IsnaLead.findOne({ event }).sort({ num: -1 }).select({ num: 1 }).lean();
    try {
      const lead = await IsnaLead.create({
        ...doc,
        num: (last?.num ?? 0) + 1,
        event,
        stage: isIsnaStage(body.stage) ? body.stage : "email",
        priority: isIsnaPriority(body.priority) ? body.priority : null,
        needsContact: !doc.phone || !doc.email,
        region,
        createdBy: access.userid,
      });
      return NextResponse.json(lead.toObject(), { status: 201 });
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
    }
  }
  return NextResponse.json({ error: "Please try again." }, { status: 409 });
}
