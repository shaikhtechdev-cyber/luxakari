import { redirect } from "next/navigation";
import UsersManager from "@/components/admin/UsersManager";
import { getAdmin } from "@/lib/admin";
import { can } from "@/lib/rbac";

// Super Admins and Region Admins only; the API re-checks every change.
export default async function UsersPage() {
  const admin = await getAdmin();
  if (!admin || !can(admin.access, "users.manage")) redirect("/admin");
  return <UsersManager />;
}
