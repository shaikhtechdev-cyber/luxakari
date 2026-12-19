import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { requireAdminApi } from "@/lib/admin";
import { connectToDatabase } from "@/lib/mongodb";
import { ROLE_TO_AMANAVEST_TYPE, canManage, creatableRoles, isRegion, isRole, needsRegion, type Region } from "@/lib/rbac";
import { EMAIL_RE, newUserid, tempPassword } from "@/lib/staff";
import { AccessGrant } from "@/models/AccessGrant";
import { StaffUser } from "@/models/StaffUser";
import { User } from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/users                      people this admin manages (users page)
 * GET /api/admin/users?assignable=1&region= active people a lead in that region can be assigned to
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  if (params.get("assignable")) {
    const auth = await requireAdminApi("leads.assignPerson");
    if ("response" in auth) return auth.response;
    const region = params.get("region");
    if (!isRegion(region) || (auth.access.region && auth.access.region !== region)) {
      return NextResponse.json({ items: [] });
    }
    await connectToDatabase();
    const items = await AccessGrant.find(
      { app: "luxakari", active: true, region, role: { $in: ["region_admin", "team", "agent"] } },
      { userid: 1, name: 1, role: 1, _id: 0 },
    )
      .sort({ role: 1, name: 1 })
      .lean();
    return NextResponse.json({ items });
  }

  const auth = await requireAdminApi("users.manage");
  if ("response" in auth) return auth.response;
  const { access } = auth;

  await connectToDatabase();
  const filter = access.role === "super_admin" ? { app: "luxakari" } : { app: "luxakari", region: access.region };
  const grants = await AccessGrant.find(filter).sort({ role: 1, name: 1 }).lean();

  // Last sign-in, from whichever user list the account lives in.
  const ids = grants.map((g) => g.userid);
  const [staff, amanavest] = await Promise.all([
    StaffUser.find({ userid: { $in: ids } }, { userid: 1, lastlogin: 1 }).lean(),
    User.find({ userid: { $in: ids } }, { userid: 1, lastlogin: 1 }).lean(),
  ]);
  const lastLogin = new Map([...amanavest, ...staff].map((u) => [u.userid, u.lastlogin ?? null]));

  return NextResponse.json({
    items: grants.map((g) => ({
      userid: g.userid,
      name: g.name,
      email: g.email,
      role: g.role,
      region: g.region,
      viewAll: !!g.viewAll,
      active: g.active,
      source: g.source,
      grantedByName: g.grantedByName ?? "",
      createdAt: g.createdAt,
      lastLogin: lastLogin.get(g.userid) ?? null,
      manageable: g.userid !== access.userid && canManage(access, { role: g.role, region: g.region }),
    })),
    viewer: { userid: access.userid, role: access.role, region: access.region, creatableRoles: creatableRoles(access) },
  });
}

/**
 * POST { name, email, phone?, role, region?, viewAll?, password? }
 * Creates a Luxakari staff account, or, if the email already has an Amanavest account, gives
 * that account access instead (they sign in with their Amanavest password).
 */
export async function POST(request: Request) {
  const auth = await requireAdminApi("users.manage");
  if ("response" in auth) return auth.response;
  const { access } = auth;

  const body = await request.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 120);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone ?? "").trim().slice(0, 40);
  const role = body.role;
  // Region Admins can only add people to their own region.
  const region: Region | null = access.role === "region_admin" ? access.region : isRegion(body.region) ? body.region : null;

  if (!name || !EMAIL_RE.test(email)) return NextResponse.json({ error: "Enter a name and a valid email address." }, { status: 400 });
  if (!isRole(role)) return NextResponse.json({ error: "Choose a role." }, { status: 400 });
  if (needsRegion(role) && !region) return NextResponse.json({ error: "Choose a region." }, { status: 400 });
  // Only a Super Admin can let a Region Admin or team member see every region.
  const viewAll = access.role === "super_admin" && body.viewAll === true && (role === "region_admin" || role === "team");
  const target = { role, region: needsRegion(role) ? region : null, viewAll };
  if (!canManage(access, target)) return NextResponse.json({ error: "You can't create that role." }, { status: 403 });

  let password = typeof body.password === "string" ? body.password : "";
  if (password && password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });

  await connectToDatabase();

  if (await AccessGrant.exists({ app: "luxakari", email })) {
    return NextResponse.json({ error: "This email already has Luxakari access. Edit it in the list instead." }, { status: 409 });
  }

  const grantedBy = { grantedBy: access.userid, grantedByName: access.name };
  const emailExact = new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"); // Amanavest may store capitals
  const amanavest = await User.findOne({ email: emailExact },{ userid: 1, name: 1, deleted: 1, status: 1 }).lean();
  const existingStaff = await StaffUser.findOne({ email }, { userid: 1, name: 1 }).lean();

  if (amanavest && !amanavest.deleted) {
    await AccessGrant.create({ app: "luxakari", userid: amanavest.userid, source: "amanavest", name: amanavest.name || name, email, ...target, ...grantedBy });
    return NextResponse.json({ created: "linked", message: "This person already has an Amanavest account. They can sign in with their Amanavest password." }, { status: 201 });
  }

  if (existingStaff) {
    await AccessGrant.create({ app: "luxakari", userid: existingStaff.userid, source: "luxakari", name: existingStaff.name, email, ...target, ...grantedBy });
    return NextResponse.json({ created: "restored", message: "Access restored to their existing Luxakari login." }, { status: 201 });
  }

  const generated = !password;
  if (generated) password = tempPassword();
  const userid = await newUserid();
  await StaffUser.create({
    userid,
    name,
    email,
    phone: phone || undefined,
    password: await bcrypt.hash(password, 10),
    type: ROLE_TO_AMANAVEST_TYPE[role],
    status: "Active",
    addedby: access.userid,
    inserton: new Date(),
  });
  await AccessGrant.create({ app: "luxakari", userid, source: "luxakari", name, email, ...target, ...grantedBy });

  return NextResponse.json({ created: "new", userid, tempPassword: generated ? password : undefined }, { status: 201 });
}
