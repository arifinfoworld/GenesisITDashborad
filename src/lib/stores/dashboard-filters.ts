"use client";

import { create } from "zustand";
import type { TicketPriority } from "@prisma/client";

type DashboardFilters = {
  year: number;
  month: number | null;
  departmentId: string | null;
  priority: TicketPriority | null;
  setYear: (year: number) => void;
  setMonth: (month: number | null) => void;
  setDepartmentId: (departmentId: string | null) => void;
  setPriority: (priority: TicketPriority | null) => void;
};

export const useDashboardFilters = create<DashboardFilters>((set) => ({
  year: new Date().getFullYear(),
  month: null,
  departmentId: null,
  priority: null,
  setYear: (year) => set({ year }),
  setMonth: (month) => set({ month }),
  setDepartmentId: (departmentId) => set({ departmentId }),
  setPriority: (priority) => set({ priority }),
}));
