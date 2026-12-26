import type {
  ApplicationStatus,
  AssetStatus,
  IncidentSeverity,
  TicketPriority,
  TicketStatus,
} from "@prisma/client";
import type { DashboardKpis } from "@/lib/dashboard/kpis";

type DashboardThreshold = { greenThreshold: number; amberThreshold: number };

export type DashboardResponse = {
  filters: {
    year?: number;
    month?: number;
    departmentId?: string;
    priority?: TicketPriority;
    start: string;
    end: string;
  };
  kpis: DashboardKpis;
  thresholds: {
    availability: DashboardThreshold;
    slaCompliance: DashboardThreshold;
    cloudUtilization: DashboardThreshold;
    assetHealth: DashboardThreshold;
  };
  serviceAvailability: {
    id: string;
    name: string;
    healthScore: number;
    status: ApplicationStatus;
  }[];
  serviceDeskPerformance: { date: string; opened: number; resolved: number }[];
  infrastructure: { metrics: { type: string; value: number | null; unit: string }[] };
  applicationPortfolio: { status: ApplicationStatus; count: number }[];
  assetStatusCounts: { status: AssetStatus; count: number }[];
  cloudCostByService: {
    serviceId: string;
    service: string;
    category: string;
    budget: number;
    actual: number;
    variance: number;
    variancePercent: number | null;
  }[];
  serviceRequestCounts: { status: TicketStatus; count: number }[];
  statusCounts: { status: TicketStatus; count: number }[];
  slaHeatmap: {
    dayOfWeek: number;
    day: string;
    priorities: { priority: TicketPriority; total: number; compliance: number | null }[];
  }[];
  incidentAnalysis: { severity: IncidentSeverity; count: number }[];
  recentIncidents: {
    id: string;
    incidentNumber: string;
    title: string;
    severity: IncidentSeverity;
    startedAt: string;
    resolvedAt: string | null;
    application: { name: string } | null;
    server: { hostname: string } | null;
    ticket: { ticketNumber: string } | null;
  }[];
  recentTickets: {
    id: string;
    ticketNumber: string;
    title: string;
    type: string;
    status: TicketStatus;
    priority: TicketPriority;
    createdAt: string;
    firstResponseAt: string | null;
    resolvedAt: string | null;
    requester: { name: string };
    assignee: { name: string } | null;
  }[];
};

export type DepartmentOption = {
  id: string;
  name: string;
  code: string;
};
