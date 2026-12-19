import { redirect } from "next/navigation";
import IsnaLeadsDashboard from "@/components/admin/IsnaLeadsDashboard";
import { getAdmin } from "@/lib/admin";
import { can } from "@/lib/rbac";

// The API re-checks permissions and scope on every request.
export default async function IsnaLeadsPage() {
  const admin = await getAdmin();
  if (!admin || !can(admin.access, "leads.view")) redirect("/admin");
  return <IsnaLeadsDashboard />;
}
