import { getServerSession } from "next-auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CapacityPlanning } from "@/components/workspace/capacity-planning";
import { AuditLogWorkspace } from "@/components/workspace/audit-log-workspace";
import { SlaTracking } from "@/components/workspace/sla-tracking";
import { ResourceWorkspace } from "@/components/workspace/resource-workspace";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { authOptions } from "@/lib/auth";
import { getResourceConfig, settingsLinks } from "@/lib/workspace/resource-config";

type ModulePageProps = { params: Promise<{ module: string[] }> };

function SettingsHome() {
  return (
    <main className="p-4 md:p-8">
      <Card>
        <CardHeader>
          <CardTitle>Settings</CardTitle>
          <CardDescription>Manage access, organizational data, alerting, and dashboard configuration.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {settingsLinks.map((item) => (
            <Link
              className="rounded-xl border p-4 transition-colors hover:border-accent hover:bg-muted/40"
              href={item.href}
              key={item.href}
            >
              <p className="text-sm font-semibold">{item.label}</p>
              <p className="mt-1 text-xs text-slate-500">Open {item.label.toLowerCase()} settings</p>
            </Link>
          ))}
          <Link
            className="rounded-xl border p-4 transition-colors hover:border-accent hover:bg-muted/40"
            href="/sla"
          >
            <p className="text-sm font-semibold">SLA policies</p>
            <p className="mt-1 text-xs text-slate-500">Configure ticket response and resolution targets</p>
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}

export default async function ModulePage({ params }: ModulePageProps) {
  const { module } = await params;
  const path = module.join("/");
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/${path}`)}`);
  }

  if (path === "settings") {
    return (
      <WorkspaceShell title="Settings" description="Configure the IT operations workspace.">
        <SettingsHome />
      </WorkspaceShell>
    );
  }

  if (path === "settings/audit-logs") {
    return (
      <WorkspaceShell title="Audit Log" description="Review actor-attributed changes to managed records.">
        <AuditLogWorkspace />
      </WorkspaceShell>
    );
  }

  if (path === "sla") {
    return (
      <WorkspaceShell title="SLA Tracking" description="Compare service targets with realized response and resolution performance.">
        <SlaTracking />
      </WorkspaceShell>
    );
  }

  const config = getResourceConfig(path);
  if (config) {
    return (
      <WorkspaceShell title={config.title} description={config.description}>
        <ResourceWorkspace config={config} />
      </WorkspaceShell>
    );
  }

  if (path === "capacity") {
    return (
      <WorkspaceShell
        title="Capacity Planning"
        description="Review recent compute, storage, and network metrics across managed infrastructure."
      >
        <CapacityPlanning />
      </WorkspaceShell>
    );
  }

  notFound();
}
