export type ResourceOption = { value: string; label: string };
export type ResourceField = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select" | "date" | "checkbox" | "list";
  required?: boolean;
  create?: boolean;
  edit?: boolean;
  nullable?: boolean;
  defaultValue?: string | boolean;
  options?: readonly string[];
  optionSource?: "departments" | "roles" | "users" | "cloud-services";
};
export type ResourceColumn = { key: string; label: string };
export type ResourceFilter = { key: string; label: string; options: readonly string[] };

export type ResourceConfig = {
  endpoint: string;
  title: string;
  description: string;
  singular: string;
  columns: readonly ResourceColumn[];
  fields: readonly ResourceField[];
  defaultSort: string;
  sortFields: readonly ResourceOption[];
  filters?: readonly ResourceFilter[];
  ticketBulkActions?: boolean;
};

const ticketStatuses = ["NEW", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"];
const priorities = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
const resourceConfigs: Record<string, ResourceConfig> = {
  "service-desk": {
    endpoint: "tickets",
    title: "Service Desk",
    description: "Track, triage, and resolve incidents and service requests.",
    singular: "ticket",
    defaultSort: "createdAt",
    sortFields: [
      { value: "createdAt", label: "Created" },
      { value: "updatedAt", label: "Updated" },
      { value: "priority", label: "Priority" },
      { value: "status", label: "Status" },
      { value: "ticketNumber", label: "Ticket number" },
    ],
    filters: [
      { key: "status", label: "All statuses", options: ticketStatuses },
      { key: "priority", label: "All priorities", options: priorities },
    ],
    ticketBulkActions: true,
    columns: [
      { key: "ticketNumber", label: "Ticket" },
      { key: "title", label: "Summary" },
      { key: "type", label: "Type" },
      { key: "priority", label: "Priority" },
      { key: "status", label: "Status" },
      { key: "requester.name", label: "Requester" },
      { key: "assignee.name", label: "Assignee" },
      { key: "createdAt", label: "Created" },
      { key: "dueAt", label: "SLA due" },
    ],
    fields: [
      { name: "title", label: "Title", required: true },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "type", label: "Type", type: "select", required: true, options: ["INCIDENT", "SERVICE_REQUEST", "CHANGE", "PROBLEM"] },
      { name: "priority", label: "Priority", type: "select", required: true, options: priorities, defaultValue: "MEDIUM" },
      { name: "status", label: "Status", type: "select", options: ticketStatuses, create: false },
      { name: "assigneeId", label: "Assignee", type: "select", optionSource: "users", nullable: true },
      { name: "departmentId", label: "Department", type: "select", optionSource: "departments", nullable: true },
      { name: "dueAt", label: "SLA due date", type: "date", nullable: true },
    ],
  },
  infrastructure: {
    endpoint: "servers",
    title: "Infrastructure",
    description: "Monitor server inventory, status, environment, and uptime.",
    singular: "server",
    defaultSort: "hostname",
    sortFields: [
      { value: "hostname", label: "Hostname" },
      { value: "status", label: "Status" },
      { value: "uptimePercent", label: "Uptime" },
      { value: "createdAt", label: "Created" },
    ],
    filters: [{ key: "status", label: "All statuses", options: ["ONLINE", "DEGRADED", "OFFLINE", "MAINTENANCE"] }],
    columns: [
      { key: "hostname", label: "Hostname" },
      { key: "environment", label: "Environment" },
      { key: "location", label: "Location" },
      { key: "operatingSystem", label: "Operating system" },
      { key: "status", label: "Status" },
      { key: "uptimePercent", label: "Uptime" },
    ],
    fields: [
      { name: "hostname", label: "Hostname", required: true },
      { name: "environment", label: "Environment", required: true },
      { name: "location", label: "Location", required: true },
      { name: "operatingSystem", label: "Operating system", required: true },
      { name: "status", label: "Status", type: "select", options: ["ONLINE", "DEGRADED", "OFFLINE", "MAINTENANCE"], defaultValue: "ONLINE" },
      { name: "uptimePercent", label: "Uptime (%)", type: "number", defaultValue: "100" },
    ],
  },
  applications: {
    endpoint: "applications",
    title: "Applications",
    description: "Manage application ownership and operational health.",
    singular: "application",
    defaultSort: "name",
    sortFields: [
      { value: "name", label: "Name" },
      { value: "status", label: "Status" },
      { value: "healthScore", label: "Health score" },
      { value: "createdAt", label: "Created" },
    ],
    filters: [{ key: "status", label: "All statuses", options: ["HEALTHY", "WARNING", "CRITICAL"] }],
    columns: [
      { key: "name", label: "Application" },
      { key: "category", label: "Category" },
      { key: "status", label: "Health" },
      { key: "healthScore", label: "Health score" },
      { key: "owner.name", label: "Owner" },
      { key: "department.name", label: "Department" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "category", label: "Category", required: true },
      { name: "status", label: "Status", type: "select", options: ["HEALTHY", "WARNING", "CRITICAL"], defaultValue: "HEALTHY" },
      { name: "healthScore", label: "Health score (%)", type: "number", defaultValue: "100" },
      { name: "description", label: "Description", type: "textarea", nullable: true },
      { name: "ownerId", label: "Owner", type: "select", optionSource: "users", nullable: true },
      { name: "departmentId", label: "Department", type: "select", optionSource: "departments", nullable: true },
    ],
  },
  assets: {
    endpoint: "assets",
    title: "Asset Inventory",
    description: "Manage hardware and software inventory, assignments, and condition.",
    singular: "asset",
    defaultSort: "assetTag",
    sortFields: [
      { value: "assetTag", label: "Asset tag" },
      { value: "name", label: "Name" },
      { value: "status", label: "Status" },
      { value: "warrantyExpiry", label: "Warranty expiry" },
      { value: "createdAt", label: "Created" },
    ],
    filters: [{ key: "status", label: "All statuses", options: ["IN_USE", "IN_STOCK", "IN_REPAIR", "RETIRED", "LOST"] }],
    columns: [
      { key: "assetTag", label: "Asset tag" },
      { key: "name", label: "Asset" },
      { key: "type", label: "Type" },
      { key: "manufacturer", label: "Manufacturer" },
      { key: "status", label: "Status" },
      { key: "assignedTo.name", label: "Assigned to" },
      { key: "department.name", label: "Department" },
      { key: "warrantyExpiry", label: "Warranty expiry" },
    ],
    fields: [
      { name: "assetTag", label: "Asset tag", required: true },
      { name: "name", label: "Name", required: true },
      { name: "type", label: "Type", type: "select", required: true, options: ["HARDWARE", "SOFTWARE", "NETWORK", "PERIPHERAL"] },
      { name: "status", label: "Status", type: "select", options: ["IN_USE", "IN_STOCK", "IN_REPAIR", "RETIRED", "LOST"], defaultValue: "IN_STOCK" },
      { name: "manufacturer", label: "Manufacturer", nullable: true },
      { name: "model", label: "Model", nullable: true },
      { name: "serialNumber", label: "Serial number", nullable: true },
      { name: "purchaseCost", label: "Purchase cost", type: "number", nullable: true },
      { name: "assignedToId", label: "Assigned to", type: "select", optionSource: "users", nullable: true },
      { name: "departmentId", label: "Department", type: "select", optionSource: "departments", nullable: true },
    ],
  },
  "cloud-costs": {
    endpoint: "cloud-costs",
    title: "Cloud Cost Control",
    description: "Review and maintain monthly cloud budgets and actual spend.",
    singular: "cloud cost",
    defaultSort: "year",
    sortFields: [
      { value: "year", label: "Year" },
      { value: "month", label: "Month" },
      { value: "budget", label: "Budget" },
      { value: "actual", label: "Actual spend" },
    ],
    columns: [
      { key: "service.name", label: "Service" },
      { key: "service.provider", label: "Provider" },
      { key: "year", label: "Year" },
      { key: "month", label: "Month" },
      { key: "budget", label: "Budget" },
      { key: "actual", label: "Actual" },
      { key: "currency", label: "Currency" },
    ],
    fields: [
      { name: "serviceId", label: "Cloud service", type: "select", required: true, optionSource: "cloud-services" },
      { name: "year", label: "Year", type: "number", required: true },
      { name: "month", label: "Month (1–12)", type: "number", required: true },
      { name: "budget", label: "Budget", type: "number", required: true },
      { name: "actual", label: "Actual spend", type: "number", required: true },
      { name: "currency", label: "Currency", required: true },
    ],
  },
  incidents: {
    endpoint: "incidents",
    title: "Incident Management",
    description: "Review reported service disruptions and their resolution status.",
    singular: "incident",
    defaultSort: "startedAt",
    sortFields: [
      { value: "startedAt", label: "Started" },
      { value: "severity", label: "Severity" },
      { value: "createdAt", label: "Created" },
    ],
    filters: [{ key: "severity", label: "All severities", options: ["LOW", "MEDIUM", "HIGH", "CRITICAL"] }],
    columns: [
      { key: "title", label: "Incident" },
      { key: "severity", label: "Severity" },
      { key: "application.name", label: "Application" },
      { key: "server.hostname", label: "Server" },
      { key: "startedAt", label: "Started" },
      { key: "resolvedAt", label: "Resolved" },
    ],
    fields: [
      { name: "title", label: "Title", required: true },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "severity", label: "Severity", type: "select", required: true, options: ["LOW", "MEDIUM", "HIGH", "CRITICAL"] },
      { name: "startedAt", label: "Started at", type: "date" },
      { name: "resolvedAt", label: "Resolved at", type: "date", nullable: true },
    ],
  },
  sla: {
    endpoint: "sla-policies",
    title: "SLA Tracking",
    description: "Configure response and resolution targets by ticket priority.",
    singular: "SLA policy",
    defaultSort: "priority",
    sortFields: [
      { value: "priority", label: "Priority" },
      { value: "name", label: "Name" },
      { value: "createdAt", label: "Created" },
    ],
    filters: [{ key: "priority", label: "All priorities", options: priorities }],
    columns: [
      { key: "name", label: "Policy" },
      { key: "priority", label: "Priority" },
      { key: "responseTimeMinutes", label: "Response (min)" },
      { key: "resolutionTimeMinutes", label: "Resolution (min)" },
      { key: "isActive", label: "Active" },
      { key: "_count.tickets", label: "Tickets" },
    ],
    fields: [
      { name: "name", label: "Policy name", required: true },
      { name: "priority", label: "Priority", type: "select", required: true, options: priorities },
      { name: "responseTimeMinutes", label: "Response target (minutes)", type: "number", required: true },
      { name: "resolutionTimeMinutes", label: "Resolution target (minutes)", type: "number", required: true },
      { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  reports: {
    endpoint: "reports",
    title: "Reports",
    description: "Create scheduled or on-demand operational reports.",
    singular: "report",
    defaultSort: "createdAt",
    sortFields: [
      { value: "name", label: "Name" },
      { value: "createdAt", label: "Created" },
      { value: "nextRunAt", label: "Next run" },
    ],
    columns: [
      { key: "name", label: "Report" },
      { key: "format", label: "Format" },
      { key: "frequency", label: "Frequency" },
      { key: "createdBy.name", label: "Created by" },
      { key: "nextRunAt", label: "Next run" },
      { key: "createdAt", label: "Created" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description", type: "textarea", nullable: true },
      { name: "format", label: "Format", type: "select", required: true, options: ["PDF", "EXCEL", "CSV"] },
      { name: "frequency", label: "Frequency", type: "select", required: true, options: ["ON_DEMAND", "DAILY", "WEEKLY", "MONTHLY"], defaultValue: "ON_DEMAND" },
      { name: "nextRunAt", label: "Next run", type: "date", nullable: true },
    ],
  },
  "settings/users": {
    endpoint: "users",
    title: "Users",
    description: "Manage dashboard accounts, access roles, and department assignments.",
    singular: "user",
    defaultSort: "name",
    sortFields: [
      { value: "name", label: "Name" },
      { value: "email", label: "Email" },
      { value: "createdAt", label: "Created" },
    ],
    columns: [
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "role.name", label: "Role" },
      { key: "department.name", label: "Department" },
      { key: "isActive", label: "Active" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "email", label: "Email", required: true },
      { name: "password", label: "Temporary password (12+ characters)", required: true, create: true, edit: false },
      { name: "roleId", label: "Role", type: "select", required: true, optionSource: "roles" },
      { name: "departmentId", label: "Department", type: "select", optionSource: "departments", nullable: true },
      { name: "isActive", label: "Active", type: "checkbox", create: false },
    ],
  },
  "settings/roles": {
    endpoint: "roles",
    title: "Roles & Permissions",
    description: "Manage role definitions and API permissions.",
    singular: "role",
    defaultSort: "name",
    sortFields: [{ value: "name", label: "Name" }, { value: "createdAt", label: "Created" }],
    columns: [
      { key: "name", label: "Role" },
      { key: "description", label: "Description" },
      { key: "permissions", label: "Permissions" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "permissions", label: "Permissions (comma-separated)", type: "list", required: true },
    ],
  },
  "settings/departments": {
    endpoint: "departments",
    title: "Departments",
    description: "Maintain organizational departments and codes.",
    singular: "department",
    defaultSort: "name",
    sortFields: [
      { value: "name", label: "Name" },
      { value: "code", label: "Code" },
      { value: "createdAt", label: "Created" },
    ],
    columns: [
      { key: "name", label: "Department" },
      { key: "code", label: "Code" },
      { key: "description", label: "Description" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "code", label: "Code", required: true },
      { name: "description", label: "Description", type: "textarea", nullable: true },
    ],
  },
  "settings/cloud-services": {
    endpoint: "cloud-services",
    title: "Cloud Services",
    description: "Maintain cloud providers, service categories, and regions.",
    singular: "cloud service",
    defaultSort: "name",
    sortFields: [
      { value: "name", label: "Name" },
      { value: "provider", label: "Provider" },
      { value: "category", label: "Category" },
    ],
    columns: [
      { key: "name", label: "Service" },
      { key: "provider", label: "Provider" },
      { key: "category", label: "Category" },
      { key: "region", label: "Region" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "provider", label: "Provider", required: true },
      { name: "category", label: "Category", type: "select", required: true, options: ["COMPUTE", "STORAGE", "DATABASE", "NETWORK", "ANALYTICS", "SECURITY", "OTHER"] },
      { name: "region", label: "Region", required: true },
    ],
  },
  "settings/alert-rules": {
    endpoint: "alert-rules",
    title: "Alert Rules",
    description: "Configure threshold rules used to flag operational risks.",
    singular: "alert rule",
    defaultSort: "name",
    sortFields: [
      { value: "name", label: "Name" },
      { value: "metric", label: "Metric" },
      { value: "createdAt", label: "Created" },
    ],
    filters: [{ key: "isEnabled", label: "All rules", options: ["true", "false"] }],
    columns: [
      { key: "name", label: "Rule" },
      { key: "metric", label: "Metric" },
      { key: "operator", label: "Condition" },
      { key: "threshold", label: "Threshold" },
      { key: "isEnabled", label: "Enabled" },
    ],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "metric", label: "Metric", type: "select", required: true, options: ["SLA_COMPLIANCE", "CPU", "RAM", "DISK", "CLOUD_BUDGET", "APPLICATION_HEALTH", "ASSET_HEALTH"] },
      { name: "operator", label: "Operator", type: "select", required: true, options: ["GREATER_THAN", "GREATER_THAN_OR_EQUAL", "LESS_THAN", "LESS_THAN_OR_EQUAL"] },
      { name: "threshold", label: "Threshold", type: "number", required: true },
      { name: "isEnabled", label: "Enabled", type: "checkbox", defaultValue: true },
    ],
  },
  "settings/dashboard-thresholds": {
    endpoint: "dashboard-thresholds",
    title: "Dashboard Thresholds",
    description: "Set configurable green and amber performance bands.",
    singular: "threshold",
    defaultSort: "metric",
    sortFields: [{ value: "metric", label: "Metric" }, { value: "updatedAt", label: "Updated" }],
    columns: [
      { key: "metric", label: "Metric" },
      { key: "greenThreshold", label: "Green from (%)" },
      { key: "amberThreshold", label: "Amber from (%)" },
      { key: "updatedAt", label: "Updated" },
    ],
    fields: [
      { name: "metric", label: "Metric", required: true },
      { name: "greenThreshold", label: "Green threshold (%)", type: "number", required: true },
      { name: "amberThreshold", label: "Amber threshold (%)", type: "number", required: true },
    ],
  },
};

export function getResourceConfig(path: string) {
  return resourceConfigs[path];
}

export const settingsLinks = [
  { href: "/settings/users", label: "Users" },
  { href: "/settings/roles", label: "Roles & permissions" },
  { href: "/settings/departments", label: "Departments" },
  { href: "/settings/cloud-services", label: "Cloud services" },
  { href: "/settings/alert-rules", label: "Alert rules" },
  { href: "/settings/dashboard-thresholds", label: "Dashboard thresholds" },
  { href: "/settings/audit-logs", label: "Audit log" },
];
