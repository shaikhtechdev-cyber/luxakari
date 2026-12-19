import { Schema, models, model, type Model, type Types } from "mongoose";
import { ISNA_EVENTS, ISNA_PRIORITIES, ISNA_STAGES, type IsnaEvent, type IsnaPriority, type IsnaStage } from "@/lib/isna";
import { REGIONS, type Region } from "@/lib/rbac";

export interface IIsnaComment {
  _id: Types.ObjectId;
  text: string;
  by: string;
  byName: string;
  at: Date;
}

/** A contact met at an ISNA convention, worked through the sales pipeline. Staff-only (no public page). */
export interface IIsnaLead {
  /** Row number, as on the team's sheet; new leads get the next number. */
  num: number;
  event: IsnaEvent;
  stage: IsnaStage;
  name: string;
  phone: string;
  email: string;
  /** Other addresses noted for the same person. */
  altEmails: string[];
  actionPoint: string;
  /** Status of the follow-up email, as the team wrote it (e.g. "Yes", "need email"). */
  emailSent: string;
  /** Still need to get their email / phone. */
  needsContact: boolean;
  location: string;
  apartmentType: string;
  visitorType: string;
  /** Team initials or name following up (e.g. SS, ZS, RP, SM). */
  followUpOwner: string;
  feedback: string;
  notes: string;
  priority: IsnaPriority | null;
  /** Who met them or passed the contact on. */
  referrer: string;
  region: Region | null;
  assignedTo: { userid: string; name: string } | null;
  comments: IIsnaComment[];
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IIsnaComment>({
  text: { type: String, required: true },
  by: { type: String, required: true },
  byName: { type: String, required: true },
  at: { type: Date, default: Date.now },
});

const str = { type: String, default: "", trim: true };

const isnaLeadSchema = new Schema<IIsnaLead>(
  {
    num: { type: Number, required: true },
    event: { type: String, enum: ISNA_EVENTS, required: true, index: true },
    stage: { type: String, enum: ISNA_STAGES, default: "email", index: true },
    name: { type: String, required: true, trim: true },
    phone: str,
    email: { type: String, default: "", trim: true, lowercase: true },
    altEmails: { type: [String], default: [] },
    actionPoint: str,
    emailSent: str,
    needsContact: { type: Boolean, default: false },
    location: str,
    apartmentType: str,
    visitorType: str,
    followUpOwner: str,
    feedback: str,
    notes: str,
    priority: { type: String, enum: [...ISNA_PRIORITIES, null], default: null },
    referrer: str,
    region: { type: String, enum: [...REGIONS, null], default: null, index: true },
    assignedTo: {
      type: new Schema({ userid: { type: String, required: true }, name: { type: String, required: true } }, { _id: false }),
      default: null,
    },
    comments: { type: [commentSchema], default: [] },
    createdBy: String,
  },
  // Shared Amanavest database, so the collection name is prefixed.
  { timestamps: true, collection: "luxakari_isna_leads" },
);

isnaLeadSchema.index({ event: 1, num: 1 }, { unique: true });
isnaLeadSchema.index({ "assignedTo.userid": 1 });

export const IsnaLead: Model<IIsnaLead> = models.IsnaLead || model<IIsnaLead>("IsnaLead", isnaLeadSchema);
