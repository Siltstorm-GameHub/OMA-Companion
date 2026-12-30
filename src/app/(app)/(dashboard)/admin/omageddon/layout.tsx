import PageTabs from "@/components/admin/PageTabs";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/roles";

/** Admin → OMAgeddon: Feedback, Special-Ziele und Neustart als Reiter. Die Werkstatt liegt im Spiel selbst. */
export default async function AdminOmageddonLayout({ children }: { children: React.ReactNode }) {
  await requireRole("admin");
  return (
    <div className="space-y-5">
      <PageHeader title="OMAgeddon" />
      <PageTabs label="OMAgeddon" tabs={[
        { href: "/admin/omageddon", label: "Feedback" },
        { href: "/admin/omageddon/ziele", label: "Special-Ziele" },
        { href: "/games/omageddon/workshop", label: "Werkstatt" },
        { href: "/admin/omageddon/neustart", label: "Neustart" },
      ]} />
      {children}
    </div>
  );
}
