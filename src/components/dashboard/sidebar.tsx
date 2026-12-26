"use client";

import {
  Activity,
  Boxes,
  Cloud,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  PackageSearch,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Service Desk", href: "/service-desk", icon: LifeBuoy },
  { label: "Infrastructure", href: "/infrastructure", icon: Activity },
  { label: "Applications", href: "/applications", icon: Boxes },
  { label: "Cloud Cost Control", href: "/cloud-costs", icon: Cloud },
  { label: "Asset Inventory", href: "/assets", icon: PackageSearch },
  { label: "SLA Tracking", href: "/sla", icon: ShieldCheck },
  { label: "Capacity Planning", href: "/capacity", icon: Gauge },
  { label: "Reports", href: "/reports", icon: FileBarChart },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <>
      {isOpen ? (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={onClose}
          type="button"
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col bg-[#0B1F3A] text-white transition-transform duration-200 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
          <Link className="flex items-center gap-3" href="/dashboard" onClick={onClose}>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-sm font-bold">
              IT
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide">NEXUS</p>
              <p className="text-[10px] tracking-[0.18em] text-slate-400">IT OPERATIONS</p>
            </div>
          </Link>
          <Button
            aria-label="Close navigation"
            className="text-slate-300 lg:hidden"
            onClick={onClose}
            size="icon"
            variant="ghost"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-4 pt-6">
          <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Workspace
          </p>
          <nav aria-label="Main navigation" className="space-y-1">
            {navigation.map(({ label, href, icon: Icon }) => {
              const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors",
                    active
                      ? "bg-accent text-white shadow-sm"
                      : "text-slate-300 hover:bg-white/10 hover:text-white",
                  )}
                  href={href}
                  key={href}
                  onClick={onClose}
                >
                  <Icon aria-hidden="true" className="h-[17px] w-[17px]" strokeWidth={1.8} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-400/20 text-xs font-semibold text-blue-200">
              {(session?.user?.name ?? "IT").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{session?.user?.name ?? "IT User"}</p>
              <p className="truncate text-[10px] text-slate-400">{session?.user?.role ?? "User"}</p>
            </div>
            <Button
              aria-label="Sign out"
              onClick={() => signOut({ callbackUrl: "/login" })}
              size="icon"
              variant="ghost"
            >
              <LogOut className="h-4 w-4 text-slate-400" />
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
}
