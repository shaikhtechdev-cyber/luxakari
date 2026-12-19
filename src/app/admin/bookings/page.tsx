import { redirect } from "next/navigation";
import BookingsDashboard from "@/components/admin/BookingsDashboard";
import { getAdmin } from "@/lib/admin";
import { can } from "@/lib/rbac";

// The API re-checks permissions and region on every request.
export default async function BookingsPage() {
  const admin = await getAdmin();
  if (!admin || !can(admin.access, "bookings.view")) redirect("/admin");
  return <BookingsDashboard />;
}
