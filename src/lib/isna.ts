/** ISNA event leads: the sales pipeline the team keeps for contacts met at the ISNA convention. */

export const ISNA_EVENTS = ["ISNA 2027", "ISNA Detroit 2026"] as const;
export type IsnaEvent = (typeof ISNA_EVENTS)[number];

/** Pipeline stages, in order. Numbers follow the team's spreadsheet legend (1, 1b, 2, 2b, 3, 4). */
export const ISNA_STAGES = [
  "email",
  "followup",
  "call",
  "whatsapp",
  "availability",
  "unit_offer",
  "booking_form",
  "deposit",
  "wait",
  "no_action",
  "closed",
] as const;
export type IsnaStage = (typeof ISNA_STAGES)[number];

export const ISNA_STAGE_LABEL: Record<IsnaStage, string> = {
  email: "1 · Email",
  followup: "1b · Follow up for details",
  call: "Call",
  whatsapp: "WhatsApp",
  availability: "2 · Send availability",
  unit_offer: "2b · Unit offer",
  booking_form: "3 · Booking form",
  deposit: "4 · 5% deposit",
  wait: "Waiting",
  no_action: "No action",
  closed: "Not proceeding",
};

/** Stages that count as "hot" (a unit is being discussed or paperwork has started). */
export const ISNA_HOT_STAGES: IsnaStage[] = ["availability", "unit_offer", "booking_form", "deposit"];

export const ISNA_PRIORITIES = ["high", "medium", "low"] as const;
export type IsnaPriority = (typeof ISNA_PRIORITIES)[number];
export const ISNA_PRIORITY_LABEL: Record<IsnaPriority, string> = { high: "High", medium: "Medium", low: "Low" };

export const ISNA_VISITOR_TYPES = ["Buyer", "Referral Agent", "Both"] as const;

export const isIsnaStage = (v: unknown): v is IsnaStage => typeof v === "string" && (ISNA_STAGES as readonly string[]).includes(v);
export const isIsnaPriority = (v: unknown): v is IsnaPriority =>
  typeof v === "string" && (ISNA_PRIORITIES as readonly string[]).includes(v);
export const isIsnaEvent = (v: unknown): v is IsnaEvent => typeof v === "string" && (ISNA_EVENTS as readonly string[]).includes(v);

/** Free-text fields staff can edit on a lead, with their length limits. */
export const ISNA_TEXT_FIELDS = {
  name: 160,
  phone: 80,
  email: 160,
  actionPoint: 300,
  emailSent: 300,
  location: 200,
  apartmentType: 200,
  visitorType: 40,
  followUpOwner: 80,
  feedback: 3000,
  notes: 3000,
  referrer: 160,
} as const;
export type IsnaTextField = keyof typeof ISNA_TEXT_FIELDS;

/** Digits for a wa.me link. US/Canada numbers are often written without the country code. */
export function whatsappNumber(phone: string): string {
  const first = phone.split(/[\/,;]| or /i)[0] ?? "";
  const digits = first.replace(/\D/g, "");
  if (digits.length === 10) return `1${digits}`;
  return digits.length >= 8 ? digits : "";
}
