import { randomInt } from "crypto";
import { StaffUser } from "@/models/StaffUser";
import { User } from "@/models/User";

/** Readable temporary password (no 0/O or 1/l/I look-alikes). */
export function tempPassword(length = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length }, () => chars[randomInt(chars.length)]).join("");
}

/** 7-digit userid in Amanavest's format, unused in both the Amanavest and Luxakari user lists. */
export async function newUserid(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const id = String(randomInt(1_000_000, 10_000_000));
    const [a, b] = await Promise.all([User.exists({ userid: id }), StaffUser.exists({ userid: id })]);
    if (!a && !b) return id;
  }
  throw new Error("Could not allocate a user id");
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
