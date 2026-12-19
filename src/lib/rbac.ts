/**
 * Role-based access control for the Luxakari admin panel.
 *
 * Pure data and functions, with no database or framework imports, so the same file can be
 * dropped into Amanavest later and used on both the server and the client.
 *
 *   super_admin   everything; creates Region Admins (and other Super Admins)
 *   region_admin  one region; creates that region's team members and external agents
 *   team          one region; works its leads and bookings
 *   agent         only the leads assigned to them
 *
 * A region admin or team member can also be given "viewAll": they then see and comment on
 * every region's leads and bookings, but assign people only within their own region.
 */

export const REGIONS = ["middle_east", "malaysia", "uk", "us_canada"] as const;
export type Region = (typeof REGIONS)[number];
export const REGION_LABEL: Record<Region, string> = {
  middle_east: "Middle East",
  malaysia: "Malaysia",
  uk: "UK",
  us_canada: "US & Canada",
};

/** Lead "Country of Residence" → sales region. Other countries wait for a Super Admin to assign them. */
export const COUNTRY_REGION: Record<string, Region> = {
  "Saudi Arabia": "middle_east",
  "United Arab Emirates": "middle_east",
  Qatar: "middle_east",
  Bahrain: "middle_east",
  Oman: "middle_east",
  Malaysia: "malaysia",
  "United Kingdom": "uk",
  "United States": "us_canada",
  Canada: "us_canada",
};

export const regionForCountry = (country: string): Region | null => COUNTRY_REGION[country] ?? null;

export const ROLES = ["super_admin", "region_admin", "team", "agent"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin",
  region_admin: "Region Admin",
  team: "Team Member",
  agent: "External Agent",
};

/** Matching Amanavest account "type", so accounts made here can move into Amanavest as-is. */
export const ROLE_TO_AMANAVEST_TYPE: Record<Role, string> = {
  super_admin: "SuperAdmin",
  region_admin: "Admin",
  team: "Team",
  agent: "ExternalAgent",
};

/** The signed-in person's Luxakari access. region is null for Super Admins (all regions). */
export interface Access {
  userid: string;
  name: string;
  email: string;
  role: Role;
  region: Region | null;
  /** Also sees (and comments on) leads and bookings from every region; edits only their own. */
  viewAll: boolean;
}

export type Permission =
  | "users.manage"
  | "bookings.view"
  | "bookings.edit"
  | "bookings.delete"
  | "leads.view"
  | "leads.comment"
  | "leads.edit"
  | "leads.create"
  | "leads.assignRegion"
  | "leads.assignPerson"
  | "leads.export"
  | "leads.delete";

const PERMISSIONS: Record<Role, readonly Permission[]> = {
  super_admin: [
    "users.manage", "bookings.view", "bookings.edit", "bookings.delete",
    "leads.view", "leads.comment", "leads.edit", "leads.create", "leads.assignRegion", "leads.assignPerson", "leads.export", "leads.delete",
  ],
  region_admin: [
    "users.manage", "bookings.view", "bookings.edit",
    "leads.view", "leads.comment", "leads.edit", "leads.create", "leads.assignPerson", "leads.export",
  ],
  team: ["bookings.view", "bookings.edit", "leads.view", "leads.comment", "leads.edit", "leads.create"],
  agent: ["leads.view", "leads.comment", "leads.edit"],
};

export function can(access: Pick<Access, "role"> | null | undefined, permission: Permission): boolean {
  return !!access && PERMISSIONS[access.role].includes(permission);
}

/** Roles this person may create or manage. */
export function creatableRoles(actor: Pick<Access, "role">): Role[] {
  if (actor.role === "super_admin") return ["super_admin", "region_admin", "team", "agent"];
  if (actor.role === "region_admin") return ["team", "agent"];
  return [];
}

/** May `actor` create or change an account with this role and region? */
export function canManage(actor: Access, target: { role: Role; region: Region | null }): boolean {
  if (!creatableRoles(actor).includes(target.role)) return false;
  if (actor.role === "super_admin") return true;
  return target.region === actor.region;
}

/** Roles that must belong to a region. */
export function needsRegion(role: Role): boolean {
  return role !== "super_admin";
}

export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);
export const isRegion = (v: unknown): v is Region => typeof v === "string" && (REGIONS as readonly string[]).includes(v);

/** Booking form properties by region, so region staff see their own bookings. */
export const PROPERTY_REGION: Record<string, Region> = {
  "KAFD — One Bedroom Apartment": "middle_east",
  "KAFD — Two Bedroom Apartment": "middle_east",
  "Ayn Al Khaif — Lux Residences": "middle_east",
  "KEC Madinah — Lux Residences": "middle_east",
  "Al Qasr — Lux Residences": "middle_east",
  "Project 12 — Lux Residences": "middle_east",
  "Lux Drive — Transportation": "middle_east",
};

export function propertiesInRegion(region: Region): string[] {
  return Object.entries(PROPERTY_REGION)
    .filter(([, r]) => r === region)
    .map(([p]) => p);
}
