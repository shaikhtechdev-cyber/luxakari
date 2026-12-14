import MasconLeadsDashboard from "@/components/admin/MasconLeadsDashboard";

// Access is checked in admin/layout.tsx; the API re-checks on every request.
export default function MasconLeadsPage() {
  return <MasconLeadsDashboard />;
}
