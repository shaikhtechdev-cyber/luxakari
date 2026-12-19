import type { FilterQuery } from "mongoose";
import { isIsnaEvent, isIsnaPriority, isIsnaStage } from "@/lib/isna";
import { isRegion } from "@/lib/rbac";
import type { IIsnaLead } from "@/models/IsnaLead";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mongo filter for the ISNA leads list/export: ?q=&event=&stage=&priority=&owner=&region=&assigned=&missing= */
export function buildIsnaFilter(params: URLSearchParams): FilterQuery<IIsnaLead> {
  const filter: FilterQuery<IIsnaLead> = {};
  const q = params.get("q")?.trim().slice(0, 100);
  if (q) {
    const re = new RegExp(escape(q), "i");
    filter.$or = [{ name: re }, { email: re }, { altEmails: re }, { phone: re }, { location: re }, { notes: re }, { referrer: re }];
  }
  const event = params.get("event");
  if (isIsnaEvent(event)) filter.event = event;
  const stage = params.get("stage");
  if (isIsnaStage(stage)) filter.stage = stage;
  const priority = params.get("priority");
  if (priority === "none") filter.priority = null;
  else if (isIsnaPriority(priority)) filter.priority = priority;
  const owner = params.get("owner");
  if (owner === "none") filter.followUpOwner = "";
  else if (owner) filter.followUpOwner = owner;
  const region = params.get("region");
  if (region === "none") filter.region = null;
  else if (isRegion(region)) filter.region = region;
  const assigned = params.get("assigned");
  if (assigned === "none") filter.assignedTo = null;
  else if (assigned) filter["assignedTo.userid"] = assigned;
  if (params.get("missing")) filter.$and = [{ $or: [{ needsContact: true }, { email: "" }, { phone: "" }] }];
  return filter;
}
