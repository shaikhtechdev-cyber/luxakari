import { Schema, models, model, type Model } from "mongoose";

/**
 * Staff accounts created in the Luxakari admin panel.
 *
 * Same field names and formats as Amanavest's "users" collection (7-digit userid, bcrypt
 * password, type, status, addedby, inserton), kept in a separate collection so nothing is
 * written into Amanavest today. Moving them into Amanavest later is a straight copy.
 */
export interface IStaffUser {
  userid: string;
  name: string;
  email: string;
  phone?: string;
  password: string;
  /** Amanavest account type: SuperAdmin, Admin, Team or ExternalAgent. */
  type: string;
  /** "Active" or "Disabled". */
  status: string;
  title?: string;
  addedby: string;
  updateby?: string;
  lastlogin?: string;
  inserton: Date;
  updateat?: Date;
}

const staffUserSchema = new Schema<IStaffUser>(
  {
    userid: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true },
    type: { type: String, required: true },
    status: { type: String, required: true, default: "Active" },
    title: String,
    addedby: { type: String, required: true },
    updateby: String,
    lastlogin: String,
    inserton: { type: Date, default: Date.now },
    updateat: Date,
  },
  { collection: "luxakari_users" },
);

export const StaffUser: Model<IStaffUser> = models.StaffUser || model<IStaffUser>("StaffUser", staffUserSchema);
