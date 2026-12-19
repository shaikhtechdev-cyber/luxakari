import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { canEditLeadRegion, leadScope, requireAdminApi } from "@/lib/admin";
import { ISNA_TEXT_FIELDS, isIsnaPriority, isIsnaStage, type IsnaTextField } from "@/lib/isna";
import { connectToDatabase } from "@/lib/mongodb";
import { can, isRegion } from "@/lib/rbac";
import { AccessGrant } from "@/models/AccessGrant";
import { IsnaLead } from "@/models/IsnaLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

/**
 * PATCH: update pipeline fields (stage, priority, notes, contact details…), region (Super Admin)
 * or assignee. Region staff edit their own region's leads; agents edit the leads assigned to them.
 * Staff who can view all regions only read and comment on other regions' leads.
 */
export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireAdminApi("leads.view");
  if ("response" in auth) return auth.response;
  const { access } = auth;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  await connectToDatabase();
  const lead = await IsnaLead.findOne({ _id: params.id, ...leadScope(access) });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const ownRegion = access.role === "agent" || canEditLeadRegion(access, lead.region);

  const fields = Object.keys(ISNA_TEXT_FIELDS).filter((f) => body[f] !== undefined) as IsnaTextField[];
  const pipeline = fields.length > 0 || body.stage !== undefined || body.priority !== undefined || body.needsContact !== undefined;
  if (pipeline) {
    if (!can(access, "leads.edit") || !ownRegion) {
      return NextResponse.json({ error: "You can only edit leads in your own region." }, { status: 403 });
    }
    for (const f of fields) {
      const v = String(body[f] ?? "").trim().slice(0, ISNA_TEXT_FIELDS[f]);
      if (f === "name" && !v) return NextResponse.json({ error: "Name can't be empty." }, { status: 400 });
      lead.set(f, v);
    }
    if (body.stage !== undefined) {
      if (!isIsnaStage(body.stage)) return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
      lead.stage = body.stage;
    }
    if (body.priority !== undefined) {
      if (body.priority !== null && !isIsnaPriority(body.priority)) return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
      lead.priority = body.priority;
    }
    if (typeof body.needsContact === "boolean") lead.needsContact = body.needsContact;
  }

  if (body.region !== undefined) {
    if (!can(access, "leads.assignRegion")) return NextResponse.json({ error: "Only a Super Admin can change the region." }, { status: 403 });
    if (body.region !== null && !isRegion(body.region)) return NextResponse.json({ error: "Invalid region" }, { status: 400 });
    if (lead.region !== body.region) {
      lead.region = body.region;
      lead.assignedTo = null; // the old assignee belongs to another region
    }
  }

  if (body.assignedTo !== undefined) {
    if (!can(access, "leads.assignPerson")) return NextResponse.json({ error: "You can't assign leads." }, { status: 403 });
    if (!canEditLeadRegion(access, lead.region)) {
      return NextResponse.json({ error: "You can only assign leads in your own region." }, { status: 403 });
    }
    if (body.assignedTo === null) {
      lead.assignedTo = null;
    } else {
      if (!lead.region) return NextResponse.json({ error: "Set the lead's region first." }, { status: 400 });
      const person = await AccessGrant.findOne({
        app: "luxakari",
        userid: String(body.assignedTo),
        active: true,
        region: lead.region,
        role: { $in: ["region_admin", "team", "agent"] },
      }).lean();
      if (!person) return NextResponse.json({ error: "That person isn't active in this lead's region." }, { status: 400 });
      lead.assignedTo = { userid: person.userid, name: person.name };
    }
  }

  await lead.save();
  return NextResponse.json(lead.toObject());
}

/** DELETE: Super Admin only. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const auth = await requireAdminApi("leads.delete");
  if ("response" in auth) return auth.response;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await connectToDatabase();
  const res = await IsnaLead.deleteOne({ _id: params.id });
  if (!res.deletedCount) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
