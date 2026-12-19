import { Schema, models, model, type Model } from "mongoose";
import { REGIONS, ROLES, type Region, type Role } from "@/lib/rbac";

/**
 * Who may use the Luxakari admin panel, with which role and region.
 *
 * Keyed by userid, which may belong to a Luxakari staff account (source "luxakari") or to an
 * existing Amanavest account (source "amanavest"). The "app" field lets Amanavest keep its own
 * grants in the same shape later.
 */
export interface IAccessGrant {
  app: string;
  userid: string;
  source: "luxakari" | "amanavest";
  name: string;
  email: string;
  role: Role;
  region: Region | null;
  /** Region Admin / Team Member who may also view every region's leads and bookings. */
  viewAll: boolean;
  active: boolean;
  grantedBy: string;
  grantedByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const accessGrantSchema = new Schema<IAccessGrant>(
  {
    app: { type: String, required: true, default: "luxakari" },
    userid: { type: String, required: true },
    source: { type: String, enum: ["luxakari", "amanavest"], required: true },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ROLES, required: true },
    region: { type: String, enum: [...REGIONS, null], default: null },
    viewAll: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    grantedBy: { type: String, required: true },
    grantedByName: String,
  },
  { timestamps: true, collection: "luxakari_access" },
);

accessGrantSchema.index({ app: 1, userid: 1 }, { unique: true });
accessGrantSchema.index({ app: 1, region: 1, role: 1 });

export const AccessGrant: Model<IAccessGrant> = models.AccessGrant || model<IAccessGrant>("AccessGrant", accessGrantSchema);
