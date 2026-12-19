import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { StaffUser } from "@/models/StaffUser";
import { resolveAccess } from "@/lib/access";
import { isAdminRole } from "@/lib/roles";

// Mirrors Amanavest2.0 lib/auth/options.ts so both sites accept and reject the
// same accounts with the same messages.
export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email.toLowerCase().trim();

        await connectToDatabase();

        // 1. Luxakari staff accounts (created in the admin panel).
        const staff = await StaffUser.findOne({ email }).lean();
        if (staff) {
          if (!(await bcrypt.compare(credentials.password, staff.password))) return null;
          if (staff.status !== "Active") {
            throw new Error("This account has been disabled. Please contact your Luxakari administrator.");
          }
          await StaffUser.updateOne({ userid: staff.userid }, { lastlogin: new Date().toISOString() });
          const access = await resolveAccess({ id: staff.userid, source: "luxakari" });
          return {
            id: staff.userid,
            email: staff.email,
            name: staff.name,
            type: staff.type,
            status: staff.status,
            title: staff.title || "",
            source: "luxakari",
            staff: !!access,
          };
        }

        // 2. Amanavest accounts (shared "users" collection).
        // Some Amanavest emails are stored with capitals, so match case-insensitively.
        const exact = new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
        const user = await User.findOne({ email: exact }).lean();
        if (!user?.password) return null;

        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) return null;

        if (user.deleted || user.status === "Deleted") {
          throw new Error("This account has been deleted. Contact info@amanavest.com if you'd like it restored.");
        }
        if (user.status === "Email") {
          throw new Error("Please verify your email before signing in. Check your inbox for the verification link.");
        }
        if (user.status === "Review") {
          throw new Error("Your account is under review. You will be able to sign in once an admin approves it.");
        }
        if (user.status !== "Active") {
          throw new Error("Your account is not active. Please contact support.");
        }

        await User.updateOne({ userid: user.userid }, { lastlogin: new Date().toISOString() });
        const access = await resolveAccess({ id: user.userid, source: "amanavest" });

        return {
          id: user.userid,
          email: user.email,
          name: user.name,
          type: user.type,
          status: user.status,
          title: user.title || "",
          source: "amanavest",
          staff: !!access,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userid = user.id;
        token.type = user.type;
        token.status = user.status;
        token.title = user.title;
        token.source = user.source;
        token.staff = user.staff;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userid as string;
        session.user.type = token.type as string;
        session.user.status = token.status as string;
        session.user.title = token.title as string;
        session.user.source = token.source ?? "amanavest";
        // Sessions from before RBAC have no staff flag: fall back to the Amanavest type check.
        session.user.staff = token.staff ?? isAdminRole(token.type);
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
