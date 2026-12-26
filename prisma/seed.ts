import { faker } from "@faker-js/faker";
import {
  ApplicationStatus,
  AssetStatus,
  AssetType,
  CloudServiceCategory,
  IncidentSeverity,
  MetricType,
  NotificationType,
  Prisma,
  PrismaClient,
  ReportFormat,
  ServerStatus,
  TicketPriority,
  TicketStatus,
  TicketType,
} from "@prisma/client";
import { addMinutes, subDays, subMonths } from "date-fns";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
faker.seed(20261127);

const roles = [
  { id: "role-admin", name: "Admin", description: "Full system administration", permissions: ["*"] },
  { id: "role-manager", name: "Manager", description: "Department operations and reporting", permissions: ["dashboard:read", "tickets:manage", "reports:manage", "assets:manage", "infrastructure:read", "applications:read", "cloud-costs:read", "incidents:manage", "sla:read", "metrics:read", "users:read", "departments:read"] },
  { id: "role-agent", name: "Agent", description: "Service desk and assigned work", permissions: ["dashboard:read", "tickets:manage", "assets:read", "infrastructure:read", "applications:read", "cloud-costs:read", "incidents:manage", "sla:read", "metrics:read", "departments:read"] },
  { id: "role-viewer", name: "Viewer", description: "Read-only dashboard access", permissions: ["dashboard:read", "tickets:read", "reports:read", "assets:read", "infrastructure:read", "applications:read", "cloud-costs:read", "incidents:read", "sla:read", "metrics:read", "departments:read"] },
];

const departments = [
  { id: "dept-it", name: "IT Operations", code: "IT" },
  { id: "dept-finance", name: "Finance", code: "FIN" },
  { id: "dept-hr", name: "People & Culture", code: "HR" },
  { id: "dept-sales", name: "Sales", code: "SAL" },
  { id: "dept-engineering", name: "Engineering", code: "ENG" },
];

const priorities = [
  { priority: TicketPriority.CRITICAL, responseTimeMinutes: 15, resolutionTimeMinutes: 240 },
  { priority: TicketPriority.HIGH, responseTimeMinutes: 60, resolutionTimeMinutes: 480 },
  { priority: TicketPriority.MEDIUM, responseTimeMinutes: 240, resolutionTimeMinutes: 1440 },
  { priority: TicketPriority.LOW, responseTimeMinutes: 480, resolutionTimeMinutes: 2880 },
];

const serviceNames = [
  ["Compute Engine", CloudServiceCategory.COMPUTE],
  ["Cloud Storage", CloudServiceCategory.STORAGE],
  ["Managed Database", CloudServiceCategory.DATABASE],
  ["Virtual Network", CloudServiceCategory.NETWORK],
  ["Analytics Platform", CloudServiceCategory.ANALYTICS],
  ["Identity & Security", CloudServiceCategory.SECURITY],
  ["Kubernetes Platform", CloudServiceCategory.COMPUTE],
  ["Backup & Recovery", CloudServiceCategory.STORAGE],
] as const;

const assetCatalog = [
  { name: "Business Laptop", type: AssetType.HARDWARE, manufacturer: "Dell" },
  { name: "Developer Laptop", type: AssetType.HARDWARE, manufacturer: "Lenovo" },
  { name: "Desktop Workstation", type: AssetType.HARDWARE, manufacturer: "HP" },
  { name: "Productivity Suite License", type: AssetType.SOFTWARE, manufacturer: "Microsoft" },
  { name: "Design Software License", type: AssetType.SOFTWARE, manufacturer: "Adobe" },
  { name: "Endpoint Security License", type: AssetType.SOFTWARE, manufacturer: "CrowdStrike" },
  { name: "Managed Network Switch", type: AssetType.NETWORK, manufacturer: "Cisco" },
  { name: "Wireless Access Point", type: AssetType.NETWORK, manufacturer: "Aruba" },
  { name: "Business Monitor", type: AssetType.PERIPHERAL, manufacturer: "Dell" },
  { name: "USB-C Docking Station", type: AssetType.PERIPHERAL, manufacturer: "Lenovo" },
] as const;

const ticketTitles = [
  "Unable to access the finance portal",
  "Laptop performance has degraded",
  "Request access to shared project workspace",
  "VPN connection drops intermittently",
  "Email calendar synchronization issue",
  "New starter equipment and account setup",
  "Application returns an error after sign-in",
  "Request software installation",
  "Printer unavailable on the third floor",
  "Multi-factor authentication reset",
  "Database report is loading slowly",
  "Network access required for project team",
];

async function seed() {
  for (const role of roles) {
    const data = {
      name: role.name,
      description: role.description,
      permissions: role.permissions,
    };
    await prisma.role.upsert({
      where: { id: role.id },
      create: { id: role.id, ...data },
      update: data,
    });
  }
  await prisma.department.createMany({ data: departments, skipDuplicates: true });

  const passwordHash = await bcrypt.hash("ChangeMe123!", 12);
  const userRows = [
    { id: "user-admin", name: "Alex Morgan", email: "admin@example.com", roleId: "role-admin", departmentId: "dept-it" },
    ...Array.from({ length: 4 }, (_, index) => ({
      id: `user-manager-${index + 1}`,
      name: faker.person.fullName(),
      email: `manager${index + 1}@example.com`,
      roleId: "role-manager",
      departmentId: departments[index % departments.length].id,
    })),
    ...Array.from({ length: 10 }, (_, index) => ({
      id: `user-agent-${index + 1}`,
      name: faker.person.fullName(),
      email: `agent${index + 1}@example.com`,
      roleId: "role-agent",
      departmentId: departments[index % departments.length].id,
    })),
    ...Array.from({ length: 5 }, (_, index) => ({
      id: `user-viewer-${index + 1}`,
      name: faker.person.fullName(),
      email: `viewer${index + 1}@example.com`,
      roleId: "role-viewer",
      departmentId: departments[index % departments.length].id,
    })),
  ];

  await prisma.user.createMany({
    data: userRows.map((user) => ({ ...user, passwordHash })),
    skipDuplicates: true,
  });

  await prisma.sLAPolicy.createMany({
    data: priorities.map((policy) => ({
      id: `sla-${policy.priority.toLowerCase()}`,
      name: `${policy.priority.toLowerCase()} priority`,
      ...policy,
    })),
    skipDuplicates: true,
  });

  const servers = Array.from({ length: 30 }, (_, index) => ({
    id: `server-${String(index + 1).padStart(2, "0")}`,
    hostname: `srv-${String(index + 1).padStart(2, "0")}.corp.example.com`,
    environment: index < 18 ? "Production" : index < 25 ? "Staging" : "Development",
    location: ["US-East", "US-West", "EU-West"][index % 3],
    operatingSystem: ["Ubuntu 24.04 LTS", "Windows Server 2022", "Red Hat Enterprise Linux 9"][index % 3],
    status: index === 11 ? ServerStatus.DEGRADED : index === 23 ? ServerStatus.MAINTENANCE : ServerStatus.ONLINE,
    uptimePercent: Number(faker.number.float({ min: 97.2, max: 99.99, fractionDigits: 2 })),
  }));
  await prisma.server.createMany({ data: servers, skipDuplicates: true });

  const applications = Array.from({ length: 25 }, (_, index) => {
    const status = index === 4 || index === 17
      ? ApplicationStatus.CRITICAL
      : index === 2 || index === 9 || index === 20
        ? ApplicationStatus.WARNING
        : ApplicationStatus.HEALTHY;
    return {
      id: `app-${String(index + 1).padStart(2, "0")}`,
      name: [
        "Employee Portal", "Customer CRM", "Finance Suite", "Identity Gateway", "Data Warehouse",
        "Project Workspace", "Service Catalog", "Messaging Platform", "Inventory Manager", "Analytics Hub",
        "Document Center", "Recruitment System", "API Gateway", "Code Repository", "Learning Portal",
        "Billing Platform", "Operations Console", "Legacy Reporting", "Mobile Device Manager",
        "Knowledge Base", "Customer Support", "Sales Enablement", "Time Tracking", "Backup Console",
        "Network Monitor",
      ][index],
      category: ["Business", "Infrastructure", "Security", "Analytics"][index % 4],
      description: faker.lorem.sentence(),
      status,
      healthScore: status === ApplicationStatus.CRITICAL ? 72 : status === ApplicationStatus.WARNING ? 89 : Number(faker.number.float({ min: 95, max: 99.9, fractionDigits: 1 })),
      ownerId: userRows[(index % 4) + 1].id,
      departmentId: departments[index % departments.length].id,
    };
  });
  await prisma.application.createMany({ data: applications, skipDuplicates: true });

  const cloudServices = serviceNames.map(([name, category], index) => ({
    id: `cloud-service-${index + 1}`,
    name,
    provider: index % 2 === 0 ? "AWS" : "Google Cloud",
    category,
    region: ["us-east-1", "us-central1", "eu-west-1"][index % 3],
  }));
  await prisma.cloudService.createMany({ data: cloudServices, skipDuplicates: true });

  const now = new Date();
  const cloudCosts = cloudServices.flatMap((service, serviceIndex) =>
    Array.from({ length: 12 }, (_, monthIndex) => {
      const monthDate = subMonths(new Date(now.getFullYear(), now.getMonth(), 1), 11 - monthIndex);
      const budget = 12000 + serviceIndex * 1700;
      const actual = budget * faker.number.float({ min: 0.82, max: 1.13, fractionDigits: 3 });
      return {
        id: `cloud-cost-${serviceIndex + 1}-${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`,
        serviceId: service.id,
        year: monthDate.getFullYear(),
        month: monthDate.getMonth() + 1,
        budget: new Prisma.Decimal(budget.toFixed(2)),
        actual: new Prisma.Decimal(actual.toFixed(2)),
      };
    }),
  );
  await prisma.cloudCost.createMany({ data: cloudCosts, skipDuplicates: true });

  const assets = Array.from({ length: 150 }, (_, index) => ({
    id: `asset-${String(index + 1).padStart(3, "0")}`,
    assetTag: `IT-${String(index + 1).padStart(5, "0")}`,
    name: `${assetCatalog[index % assetCatalog.length].name} ${index + 1}`,
    type: assetCatalog[index % assetCatalog.length].type,
    manufacturer: assetCatalog[index % assetCatalog.length].manufacturer,
    model: `Model-${2022 + (index % 4)}`,
    serialNumber: `SN-${String(index + 1).padStart(8, "0")}`,
    status: index % 17 === 0 ? AssetStatus.IN_REPAIR : index % 13 === 0 ? AssetStatus.IN_STOCK : AssetStatus.IN_USE,
    purchaseDate: subDays(now, faker.number.int({ min: 30, max: 1400 })),
    warrantyExpiry: subDays(now, faker.number.int({ min: -600, max: 500 })),
    purchaseCost: new Prisma.Decimal(faker.number.float({ min: 120, max: 3200, fractionDigits: 2 }).toFixed(2)),
    assignedToId: index % 13 === 0 ? null : userRows[(index % 14) + 1].id,
    departmentId: departments[index % departments.length].id,
  }));
  await prisma.asset.createMany({ data: assets, skipDuplicates: true });

  const statuses = Object.values(TicketStatus);
  const ticketRows = Array.from({ length: 300 }, (_, index) => {
    const policy = priorities[index % priorities.length];
    const priority = policy.priority;
    const status = statuses[(index * 7) % statuses.length];
    const createdAt = subDays(now, faker.number.int({ min: 0, max: 150 }));
    const isResolved = status === TicketStatus.RESOLVED || status === TicketStatus.CLOSED;
    const resolvedAt = isResolved
      ? new Date(
          Math.min(
            now.getTime(),
            addMinutes(createdAt, faker.number.int({ min: 20, max: policy.resolutionTimeMinutes * 2 })).getTime(),
          ),
        )
      : null;
    const firstResponseAt = new Date(
      Math.min(
        now.getTime(),
        resolvedAt?.getTime() ?? Number.POSITIVE_INFINITY,
        addMinutes(createdAt, faker.number.int({ min: 5, max: Math.max(policy.responseTimeMinutes * 2, 10) })).getTime(),
      ),
    );
    return {
      id: `ticket-${String(index + 1).padStart(3, "0")}`,
      ticketNumber: `IT-${String(index + 1).padStart(6, "0")}`,
      title: ticketTitles[index % ticketTitles.length],
      description: faker.lorem.paragraph(),
      type: Object.values(TicketType)[index % Object.values(TicketType).length],
      status,
      priority,
      requesterId: userRows[(index % 19) + 1].id,
      assigneeId: index % 9 === 0 ? null : userRows[(index % 14) + 1].id,
      departmentId: departments[index % departments.length].id,
      slaPolicyId: `sla-${priority.toLowerCase()}`,
      firstResponseAt,
      resolvedAt,
      dueAt: addMinutes(createdAt, policy.resolutionTimeMinutes),
      createdAt,
      updatedAt: createdAt,
    };
  });
  await prisma.ticket.createMany({ data: ticketRows, skipDuplicates: true });

  await prisma.ticketComment.createMany({
    data: ticketRows.slice(0, 60).map((ticket, index) => ({
      id: `ticket-comment-${String(index + 1).padStart(3, "0")}`,
      body: index % 2 === 0 ? "We are investigating and will provide an update shortly." : "The issue has been resolved. Please let us know if it recurs.",
      isInternal: index % 5 === 0,
      ticketId: ticket.id,
      authorId: userRows[(index % 14) + 1].id,
      createdAt: ticket.createdAt,
      updatedAt: ticket.createdAt,
    })),
    skipDuplicates: true,
  });

  const incidents = Array.from({ length: 80 }, (_, index) => {
    const ticketIndex = index * 3;
    return {
      id: `incident-${String(index + 1).padStart(3, "0")}`,
      incidentNumber: `INC-${String(index + 1).padStart(6, "0")}`,
      title: ticketTitles[index % ticketTitles.length],
      description: faker.lorem.sentence(),
      severity: Object.values(IncidentSeverity)[index % 4],
      startedAt: ticketRows[ticketIndex].createdAt,
      resolvedAt: index % 4 === 0 ? null : subDays(ticketRows[ticketIndex].createdAt, -1),
      reporterId: ticketRows[ticketIndex].requesterId,
      ticketId: ticketRows[ticketIndex].id,
      applicationId: applications[index % applications.length].id,
      serverId: servers[index % servers.length].id,
    };
  });
  await prisma.incident.createMany({ data: incidents, skipDuplicates: true });

  const metricBaseline = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());
  const metrics = [
    ...servers.flatMap((server, serverIndex) =>
      Array.from({ length: 24 }, (_, hourIndex) =>
        [MetricType.CPU, MetricType.RAM, MetricType.DISK, MetricType.NETWORK].map((type, typeIndex) => ({
          id: `metric-server-${serverIndex + 1}-${hourIndex}-${type.toLowerCase()}`,
          serverId: server.id,
          type,
          value: type === MetricType.DISK
            ? Number(faker.number.float({ min: 30, max: 92, fractionDigits: 1 }))
            : type === MetricType.NETWORK
              ? Number(faker.number.float({ min: 5, max: 85, fractionDigits: 1 }))
              : Number(faker.number.float({ min: 18 + typeIndex * 8, max: 86, fractionDigits: 1 })),
          unit: type === MetricType.NETWORK ? "Mbps" : "%",
          recordedAt: new Date(metricBaseline.getTime() - (23 - hourIndex) * 60 * 60 * 1000),
        })),
      ).flat(),
    ),
    ...applications.map((application, index) => ({
      id: `metric-application-${index + 1}`,
      applicationId: application.id,
      type: MetricType.UPTIME,
      value: application.healthScore,
      unit: "%",
      recordedAt: now,
    })),
  ];
  await prisma.metric.createMany({ data: metrics, skipDuplicates: true });

  await prisma.alertRule.createMany({
    data: [
      { id: "alert-sla", name: "SLA compliance below 85%", metric: "SLA_COMPLIANCE", operator: "LESS_THAN", threshold: 85 },
      { id: "alert-cpu", name: "Server CPU above 90%", metric: "CPU", operator: "GREATER_THAN", threshold: 90 },
      { id: "alert-cloud-budget", name: "Cloud spend exceeds budget", metric: "CLOUD_BUDGET", operator: "GREATER_THAN", threshold: 100 },
    ],
    skipDuplicates: true,
  });

  await prisma.dashboardThreshold.createMany({
    data: [
      { id: "threshold-availability", metric: "availability", greenThreshold: 95, amberThreshold: 85 },
      { id: "threshold-sla", metric: "slaCompliance", greenThreshold: 95, amberThreshold: 85 },
    ],
    skipDuplicates: true,
  });

  await prisma.report.createMany({
    data: [
      { id: "report-monthly-operations", name: "Monthly IT Operations", description: "Availability, incidents, and SLA summary", format: ReportFormat.PDF, frequency: "MONTHLY", createdById: "user-admin" },
      { id: "report-cloud-cost", name: "Cloud Cost Detail", description: "Monthly cloud budget and actual spend", format: ReportFormat.EXCEL, frequency: "ON_DEMAND", createdById: "user-admin" },
    ],
    skipDuplicates: true,
  });

  await prisma.notification.createMany({
    data: [
      { id: "notification-admin-sla", userId: "user-admin", title: "SLA review required", message: "Several high-priority tickets are approaching their response target.", type: NotificationType.WARNING },
      { id: "notification-admin-cloud", userId: "user-admin", title: "Cloud budget update", message: "Review this month's service-level cloud spend.", type: NotificationType.INFO },
    ],
    skipDuplicates: true,
  });

  console.info("Seed complete: 300 tickets, 30 servers, 25 applications, 96 monthly cloud costs, and 150 assets.");
  console.info("Demo sign-in: admin@example.com / ChangeMe123! (change this password before any shared deployment).");
}

seed()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
