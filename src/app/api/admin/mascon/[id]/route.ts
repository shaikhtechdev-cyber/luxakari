import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { canEditLeadRegion, leadScope, requireAdminApi } from "@/lib/admin";
import { connectToDatabase } from "@/lib/mongodb";
import { can, isRegion } from "@/lib/rbac";
import { AccessGrant } from "@/models/AccessGrant";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

/**
 * PATCH { region?: Region | null, assignedTo?: userid | null }
 * Super Admins set the region; Super Admins and Region Admins assign a person from that region.
 */
export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireAdminApi("leads.view");
  if ("response" in auth) return auth.response;
  const { access } = auth;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  await connectToDatabase();
  const lead = await MasconLead.findOne({ _id: params.id, ...leadScope(access) });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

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

/** DELETE: Super Admin only; removes a test or spam entry. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const auth = await requireAdminApi("leads.delete");
  if ("response" in auth) return auth.response;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await connectToDatabase();
  const res = await MasconLead.deleteOne({ _id: params.id });
  if (!res.deletedCount) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
