import type { FilterQuery } from "mongoose";
import { isRegion } from "@/lib/rbac";
import type { IMasconLead } from "@/models/MasconLead";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mongo filter for the admin MASCON leads list/export: ?q=&country=&timing=&bedrooms=&region=&assigned= */
export function buildMasconFilter(params: URLSearchParams): FilterQuery<IMasconLead> {
  const filter: FilterQuery<IMasconLead> = {};
  const q = params.get("q")?.trim().slice(0, 100);
  if (q) {
    const re = new RegExp(escape(q), "i");
    filter.$or = [{ name: re }, { email: re }, { phone: re }, { city: re }];
  }
  const country = params.get("country");
  if (country) filter.country = country;
  const timing = params.get("timing");
  if (timing) filter.umrahTiming = timing;
  const bedrooms = params.get("bedrooms");
  if (bedrooms) filter.bedrooms = bedrooms === "none" ? { $in: ["", null] } : bedrooms;
  const region = params.get("region");
  if (region === "none") filter.region = null;
  else if (isRegion(region)) filter.region = region;
  const assigned = params.get("assigned");
  if (assigned === "none") filter.assignedTo = null;
  else if (assigned) filter["assignedTo.userid"] = assigned;
  return filter;
}
