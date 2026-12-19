import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireAdminApi } from "@/lib/admin";
import { connectToDatabase } from "@/lib/mongodb";
import { ROLE_TO_AMANAVEST_TYPE, canManage, isRegion, isRole, needsRegion, type Region, type Role } from "@/lib/rbac";
import { tempPassword } from "@/lib/staff";
import { AccessGrant } from "@/models/AccessGrant";
import { IsnaLead } from "@/models/IsnaLead";
import { MasconLead } from "@/models/MasconLead";
import { StaffUser } from "@/models/StaffUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH { role?, region?, active?, viewAll?, resetPassword? }: change someone's access. */
export async function PATCH(request: Request, { params }: { params: { userid: string } }) {
  const auth = await requireAdminApi("users.manage");
  if ("response" in auth) return auth.response;
  const { access } = auth;
  if (params.userid === access.userid) {
    return NextResponse.json({ error: "You can't change your own access. Ask another admin." }, { status: 400 });
  }

  await connectToDatabase();
  const grant = await AccessGrant.findOne({ app: "luxakari", userid: params.userid });
  if (!grant || !canManage(access, { role: grant.role, region: grant.region })) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const role: Role = isRole(body.role) ? body.role : grant.role;
  let region: Region | null = body.region === undefined ? grant.region : isRegion(body.region) ? body.region : null;
  if (access.role === "region_admin") region = access.region;
  if (!needsRegion(role)) region = null;
  if (needsRegion(role) && !region) return NextResponse.json({ error: "Choose a region." }, { status: 400 });
  if (!canManage(access, { role, region })) return NextResponse.json({ error: "You can't give that role." }, { status: 403 });

  const regionChanged = grant.region !== region;
  grant.role = role;
  grant.region = region;
  if (typeof body.active === "boolean") grant.active = body.active;
  // Seeing every region is a Super Admin decision, and only for Region Admins and team members.
  if (access.role === "super_admin" && typeof body.viewAll === "boolean") grant.viewAll = body.viewAll;
  if (role !== "region_admin" && role !== "team") grant.viewAll = false;
  await grant.save();

  // Keep the mirrored Amanavest type in step, and free their leads if they left the region or were disabled.
  if (grant.source === "luxakari") {
    await StaffUser.updateOne({ userid: grant.userid }, { type: ROLE_TO_AMANAVEST_TYPE[role], updateby: access.userid, updateat: new Date() });
  }
  if (regionChanged || !grant.active) {
    await Promise.all([
      MasconLead.updateMany({ "assignedTo.userid": grant.userid }, { $set: { assignedTo: null } }),
      IsnaLead.updateMany({ "assignedTo.userid": grant.userid }, { $set: { assignedTo: null } }),
    ]);
  }

  let newPassword: string | undefined;
  if (body.resetPassword) {
    if (grant.source !== "luxakari") {
      return NextResponse.json({ error: "This is an Amanavest account; reset the password in Amanavest." }, { status: 400 });
    }
    newPassword = tempPassword();
    await StaffUser.updateOne({ userid: grant.userid }, { password: await bcrypt.hash(newPassword, 10), updateby: access.userid, updateat: new Date() });
  }

  return NextResponse.json({ success: true, tempPassword: newPassword });
}
