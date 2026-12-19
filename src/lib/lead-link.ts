import { randomBytes } from "crypto";

/** Unguessable secret for a lead's private page. */
export const newLeadToken = () => randomBytes(24).toString("base64url");

/** Public site address for links in emails and WhatsApp messages. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || "https://luxakari.com").replace(/\/+$/, "");
}

export const leadPageUrl = (token: string) => `${siteUrl()}/events/mascon2026/entry/${token}`;
