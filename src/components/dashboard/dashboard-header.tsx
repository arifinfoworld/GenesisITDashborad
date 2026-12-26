"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronDown, Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { TicketPriority } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { useDashboardFilters } from "@/lib/stores/dashboard-filters";
import type { DepartmentOption } from "@/lib/dashboard/types";

type DepartmentResponse = { data: DepartmentOption[] };
type Notification = { id: string; title: string; message: string; createdAt: string };
type NotificationResponse = { data: Notification[]; unreadCount: number };

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const priorityOptions: TicketPriority[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

export function DashboardHeader({ onMenuClick }: { onMenuClick: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const year = useDashboardFilters((state) => state.year);
  const month = useDashboardFilters((state) => state.month);
  const departmentId = useDashboardFilters((state) => state.departmentId);
  const priority = useDashboardFilters((state) => state.priority);
  const setYear = useDashboardFilters((state) => state.setYear);
  const setMonth = useDashboardFilters((state) => state.setMonth);
  const setDepartmentId = useDashboardFilters((state) => state.setDepartmentId);
  const setPriority = useDashboardFilters((state) => state.setPriority);

  const departmentsQuery = useQuery({
    queryKey: ["departments", "filter-options"],
    queryFn: () => apiFetch<DepartmentResponse>("/api/departments?page=1&pageSize=100"),
    staleTime: 5 * 60_000,
  });
  const notificationsQuery = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => apiFetch<NotificationResponse>("/api/notifications?unreadOnly=true&pageSize=8"),
    refetchInterval: 30_000,
  });

  async function markAsRead(notificationId: string) {
    try {
      await apiFetch(`/api/notifications/${notificationId}`, {
        method: "PATCH",
        body: JSON.stringify({ isRead: true }),
      });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Notification marked as read.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update notification.");
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b bg-background/95 px-4 backdrop-blur md:px-8">
      <div className="flex min-h-[76px] flex-wrap items-center justify-between gap-4 py-3">
        <div className="flex items-center gap-3">
          <Button aria-label="Open navigation" className="lg:hidden" onClick={onMenuClick} size="icon" variant="outline">
            <Menu className="h-4 w-4" />
          </Button>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">Overview</p>
            <h1 className="text-xl font-bold tracking-tight">IT DASHBOARD</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="filter-year">Year</label>
          <select
            className="h-9 min-w-[92px] rounded-lg border bg-card px-2.5 text-xs font-medium"
            id="filter-year"
            onChange={(event) => setYear(Number(event.target.value))}
            value={year}
          >
            {[0, 1, 2, 3].map((offset) => {
              const optionYear = new Date().getFullYear() - offset;
              return <option key={optionYear} value={optionYear}>{optionYear}</option>;
            })}
          </select>
          <label className="sr-only" htmlFor="filter-month">Month</label>
          <select
            className="h-9 min-w-[110px] rounded-lg border bg-card px-2.5 text-xs font-medium"
            id="filter-month"
            onChange={(event) => setMonth(event.target.value ? Number(event.target.value) : null)}
            value={month ?? ""}
          >
            <option value="">All months</option>
            {months.map((monthName, index) => (
              <option key={monthName} value={index + 1}>{monthName}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-department">Department</label>
          <select
            className="h-9 max-w-[150px] rounded-lg border bg-card px-2.5 text-xs font-medium"
            id="filter-department"
            onChange={(event) => setDepartmentId(event.target.value || null)}
            value={departmentId ?? ""}
          >
            <option value="">All departments</option>
            {(departmentsQuery.data?.data ?? []).map((department) => (
              <option key={department.id} value={department.id}>{department.name}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-priority">Priority</label>
          <select
            className="h-9 min-w-[110px] rounded-lg border bg-card px-2.5 text-xs font-medium"
            id="filter-priority"
            onChange={(event) =>
              setPriority(priorityOptions.find((option) => option === event.target.value) ?? null)
            }
            value={priority ?? ""}
          >
            <option value="">All priorities</option>
            {priorityOptions.map((item) => (
              <option key={item} value={item}>{item[0] + item.slice(1).toLowerCase()}</option>
            ))}
          </select>

          <div className="relative">
            <Button
              aria-expanded={notificationsOpen}
              aria-label={`Notifications, ${notificationsQuery.data?.unreadCount ?? 0} unread`}
              onClick={() => setNotificationsOpen((open) => !open)}
              size="icon"
              variant="outline"
            >
              <Bell className="h-4 w-4" />
              {(notificationsQuery.data?.unreadCount ?? 0) > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] text-white">
                  {notificationsQuery.data?.unreadCount}
                </span>
              ) : null}
            </Button>
            {notificationsOpen ? (
              <div className="absolute right-0 top-12 z-30 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border bg-card shadow-panel">
                <div className="flex items-center justify-between border-b px-4 py-3">
                  <p className="text-sm font-semibold">Notifications</p>
                  <Button onClick={() => setNotificationsOpen(false)} size="sm" variant="ghost">Close</Button>
                </div>
                {notificationsQuery.isLoading ? (
                  <p className="p-4 text-xs text-slate-500">Loading notifications...</p>
                ) : notificationsQuery.data?.data.length ? (
                  <ul className="max-h-80 divide-y overflow-y-auto">
                    {notificationsQuery.data.data.map((notification) => (
                      <li className="p-4" key={notification.id}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold">{notification.title}</p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{notification.message}</p>
                          </div>
                          <Button onClick={() => markAsRead(notification.id)} size="sm" variant="ghost">
                            Read
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="p-4 text-xs text-slate-500">You are all caught up.</p>
                )}
              </div>
            ) : null}
          </div>
          <Button
            aria-label="Toggle color theme"
            className="relative"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            size="icon"
            variant="outline"
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
          <Button className="hidden sm:inline-flex" onClick={() => router.push("/reports")} size="sm">
            Reports <ChevronDown className="h-3 w-3 rotate-[-90deg]" />
          </Button>
        </div>
      </div>
    </header>
  );
}
