import { cache } from "react";
import { getServerSession, type Session } from "next-auth";
import { NextResponse } from "next/server";
import type { FilterQuery } from "mongoose";
import { authOptions } from "@/lib/auth";
import { resolveAccess } from "@/lib/access";
import { can, propertiesInRegion, type Access, type Permission } from "@/lib/rbac";

export { resolveAccess };

/** For server components: the session and access of a signed-in staff member, else null. Cached per request. */
export const getAdmin = cache(async (): Promise<{ session: Session; access: Access } | null> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const access = await resolveAccess(session.user);
  return access ? { session, access } : null;
});

/** For API routes: the staff member's session and access, or a 401/403 response to send back. */
export async function requireAdminApi(
  permission?: Permission,
): Promise<{ session: Session; access: Access } | { response: NextResponse }> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { response: NextResponse.json({ error: "Sign in required" }, { status: 401 }) };
  }
  const access = await resolveAccess(session.user);
  if (!access || (permission && !can(access, permission))) {
    return { response: NextResponse.json({ error: "You don't have permission to do that." }, { status: 403 }) };
  }
  return { session, access };
}

/** Leads this person may see. */
export function leadScope(access: Access): FilterQuery<Record<string, unknown>> {
  if (access.role === "agent") return { "assignedTo.userid": access.userid };
  if (access.viewAll || !access.region) return {};
  return { region: access.region };
}

/** Bookings this person may see (by the property's region). Agents see none. */
export function bookingScope(access: Access): FilterQuery<Record<string, unknown>> {
  if (access.role === "agent") return { _id: { $exists: false } };
  if (access.viewAll || !access.region) return {};
  return { property: { $in: propertiesInRegion(access.region) } };
}

/** Leads this person may edit (assign): their own region's, or any for a Super Admin. */
export function canEditLeadRegion(access: Access, leadRegion: string | null | undefined): boolean {
  return access.role === "super_admin" || (!!access.region && leadRegion === access.region);
}
