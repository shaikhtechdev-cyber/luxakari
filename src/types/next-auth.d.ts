import type { DefaultSession } from "next-auth";

/** Where the account lives: a Luxakari staff account or a shared Amanavest account. */
type AccountSource = "luxakari" | "amanavest";

declare module "next-auth" {
  interface User {
    type?: string;
    status?: string;
    title?: string;
    source?: AccountSource;
    /** Had Luxakari admin access when they signed in (only used to show the Dashboard link). */
    staff?: boolean;
  }

  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      type: string;
      status: string;
      title: string;
      source: AccountSource;
      staff: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userid?: string;
    type?: string;
    status?: string;
    title?: string;
    source?: AccountSource;
    staff?: boolean;
  }
}
