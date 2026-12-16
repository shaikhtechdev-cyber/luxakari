import { Schema, models, model, type Model } from "mongoose";

export interface IMasconLead {
  name: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  familySize: string;
  umrahTiming: string;
  withFamily: string;
  bedrooms: string;
  luckyDraw: boolean;
  consentAccurate: boolean;
  consentTerms: boolean;
  consentContact: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const masconLeadSchema = new Schema<IMasconLead>(
  {
    name: { type: String, required: true, trim: true },
    // One lucky-draw entry per email address.
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    phone: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    city: { type: String, default: "", trim: true },
    familySize: { type: String, required: true },
    umrahTiming: { type: String, required: true },
    withFamily: { type: String, required: true },
    // Added after launch, so early entries have no answer.
    bedrooms: { type: String, default: "" },
    luckyDraw: { type: Boolean, required: true },
    consentAccurate: { type: Boolean, required: true },
    consentTerms: { type: Boolean, required: true },
    consentContact: { type: Boolean, required: true },
  },
  // Shared Amanavest database, so the collection name is prefixed.
  { timestamps: true, collection: "luxakari_mascon_leads" },
);

masconLeadSchema.index({ createdAt: -1 });

export const MasconLead: Model<IMasconLead> = models.MasconLead || model<IMasconLead>("MasconLead", masconLeadSchema);
