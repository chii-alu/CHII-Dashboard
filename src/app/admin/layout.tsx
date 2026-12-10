import ExecutiveNav from "@/components/layout/portal-nav-executive";

export const metadata = {
  title: "CHII Control Panel",
  description: "Accounts, roles and sign-in activity across the CHII dashboards.",
};

const TABS = [{ label: "Control Panel", href: "/admin" }, { label: "Logs", href: "/admin/logs" }] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ExecutiveNav tabs={TABS} logoHref="/executive" wordmark={{ name: "CHII", lines: ["CONTROL", "PANEL"] }} guide={false} />
      <div className="overflow-x-hidden">{children}</div>
    </>
  );
}
