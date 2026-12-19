import { redirect } from "next/navigation";
import MasconLeadsDashboard from "@/components/admin/MasconLeadsDashboard";
import { getAdmin } from "@/lib/admin";
import { can } from "@/lib/rbac";

// The API re-checks permissions and scope on every request.
export default async function MasconLeadsPage() {
  const admin = await getAdmin();
  if (!admin || !can(admin.access, "leads.view")) redirect("/admin");
  return <MasconLeadsDashboard />;
}
