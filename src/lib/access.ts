import { connectToDatabase } from "@/lib/mongodb";
import type { Access } from "@/lib/rbac";
import { AccessGrant } from "@/models/AccessGrant";
import { StaffUser } from "@/models/StaffUser";
import { User } from "@/models/User";

/**
 * Amanavest account types that get Luxakari access without an explicit grant, so nobody is
 * locked out when RBAC switches on. A grant in luxakari_access always takes precedence
 * (a Super Admin can change or remove these people's access).
 */
const AMANAVEST_DEFAULTS: Record<string, Pick<Access, "role" | "region" | "viewAll">> = {
  SuperAdmin: { role: "super_admin", region: null, viewAll: true },
  Admin: { role: "super_admin", region: null, viewAll: true },
  Team: { role: "team", region: null, viewAll: true },
};

/** The person's current Luxakari access, read fresh from the database (not from the login token). */
export async function resolveAccess(user: { id: string; source?: string }): Promise<Access | null> {
  await connectToDatabase();

  let name = "";
  let email = "";
  let amanavestType = "";
  if (user.source === "luxakari") {
    const staff = await StaffUser.findOne({ userid: user.id }, { name: 1, email: 1, status: 1 }).lean();
    if (!staff || staff.status !== "Active") return null;
    name = staff.name;
    email = staff.email;
  } else {
    const acct = await User.findOne({ userid: user.id }, { name: 1, email: 1, status: 1, type: 1, deleted: 1 }).lean();
    if (!acct || acct.deleted || acct.status !== "Active") return null;
    name = acct.name ?? "";
    email = acct.email;
    amanavestType = acct.type;
  }

  const grant = await AccessGrant.findOne({ app: "luxakari", userid: user.id }).lean();
  if (grant) {
    if (!grant.active) return null;
    const region = grant.region ?? null;
    // Super Admins, and anyone without a region, see everything.
    const viewAll = grant.role === "super_admin" || !region || (!!grant.viewAll && grant.role !== "agent");
    return { userid: user.id, name, email, role: grant.role, region, viewAll };
  }

  const fallback = AMANAVEST_DEFAULTS[amanavestType];
  return fallback && user.source !== "luxakari" ? { userid: user.id, name, email, ...fallback } : null;
}
