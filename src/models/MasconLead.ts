import { Schema, models, model, type Model, type Types } from "mongoose";
import { REGIONS, type Region } from "@/lib/rbac";

export interface ILeadComment {
  _id: Types.ObjectId;
  text: string;
  /** Shown to the person on their private link page (and emailed to them). */
  public: boolean;
  by: string;
  byName: string;
  at: Date;
  emailed?: boolean;
}

export interface IMasconLead {
  name: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  /** Early entries only (replaced by travelWith). */
  familySize: string;
  /** Family, Friends or Umrah Group. Empty on early entries. */
  travelWith: string;
  umrahTiming: string;
  withFamily: string;
  bedrooms: string;
  luckyDraw: boolean;
  consentAccurate: boolean;
  consentTerms: boolean;
  consentContact: boolean;
  /** Office region handling this lead; null until a Super Admin assigns it. */
  region: Region | null;
  /** Team member or external agent working this lead. */
  assignedTo: { userid: string; name: string } | null;
  comments: ILeadComment[];
  /** Secret for the person's private link page. Never sent to the admin list. */
  token?: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<ILeadComment>({
  text: { type: String, required: true },
  public: { type: Boolean, default: true },
  by: { type: String, required: true },
  byName: { type: String, required: true },
  at: { type: Date, default: Date.now },
  emailed: Boolean,
});

const masconLeadSchema = new Schema<IMasconLead>(
  {
    name: { type: String, required: true, trim: true },
    // One lucky-draw entry per email address.
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    phone: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    city: { type: String, default: "", trim: true },
    familySize: { type: String, default: "" },
    travelWith: { type: String, default: "" },
    umrahTiming: { type: String, required: true },
    withFamily: { type: String, required: true },
    // Added after launch, so early entries have no answer.
    bedrooms: { type: String, default: "" },
    luckyDraw: { type: Boolean, required: true },
    consentAccurate: { type: Boolean, required: true },
    consentTerms: { type: Boolean, required: true },
    consentContact: { type: Boolean, required: true },
    region: { type: String, enum: [...REGIONS, null], default: null, index: true },
    assignedTo: {
      type: new Schema({ userid: { type: String, required: true }, name: { type: String, required: true } }, { _id: false }),
      default: null,
    },
    comments: { type: [commentSchema], default: [] },
    token: { type: String, index: { unique: true, sparse: true }, select: false },
  },
  // Shared Amanavest database, so the collection name is prefixed.
  { timestamps: true, collection: "luxakari_mascon_leads" },
);

masconLeadSchema.index({ createdAt: -1 });
masconLeadSchema.index({ "assignedTo.userid": 1 });

export const MasconLead: Model<IMasconLead> = models.MasconLead || model<IMasconLead>("MasconLead", masconLeadSchema);
