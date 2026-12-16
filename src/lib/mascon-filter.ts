import type { FilterQuery } from "mongoose";
import type { IMasconLead } from "@/models/MasconLead";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mongo filter for the admin MASCON leads list/export: ?q=&country=&timing=&bedrooms= */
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
  return filter;
}
