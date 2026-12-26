import { describe, expect, it } from "vitest";
import { parseQuery } from "../src/lib/api/http";
import { dashboardFilterSchema } from "../src/lib/validation/dashboard";
import {
  dashboardThresholdCreateSchema,
  dashboardThresholdUpdateSchema,
} from "../src/lib/validation/resources";
import { ticketCreateSchema, ticketListQuerySchema } from "../src/lib/validation/tickets";

describe("API query validation", () => {
  it("applies safe pagination defaults and accepts ticket filters", () => {
    const request = new Request("http://localhost/api/tickets?page=2&pageSize=50&priority=HIGH");
    const parsed = parseQuery(request, ticketListQuerySchema);

    expect("data" in parsed).toBe(true);
    if ("data" in parsed) {
      expect(parsed.data).toMatchObject({
        page: 2,
        pageSize: 50,
        priority: "HIGH",
        sortDirection: "desc",
        sortBy: "createdAt",
      });
    }
  });

  it("rejects oversized pages and unsupported enum values", () => {
    const request = new Request("http://localhost/api/tickets?pageSize=500&status=UNKNOWN");
    const parsed = parseQuery(request, ticketListQuerySchema);

    expect("response" in parsed).toBe(true);
    if ("response" in parsed) {
      expect(parsed.response.status).toBe(400);
    }
  });

  it("rejects dashboard filters outside supported ranges", () => {
    const parsed = dashboardFilterSchema.safeParse({ year: "1800", month: "13" });
    expect(parsed.success).toBe(false);
  });
});

describe("ticket request validation", () => {
  it("requires a title and valid ticket type", () => {
    const parsed = ticketCreateSchema.safeParse({
      title: " ",
      description: "Needs investigation",
      type: "UNKNOWN",
    });

    expect(parsed.success).toBe(false);
  });

  it("uses medium priority when the client omits priority", () => {
    const parsed = ticketCreateSchema.safeParse({
      title: "VPN access request",
      description: "Please restore access to the corporate VPN.",
      type: "SERVICE_REQUEST",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.priority).toBe("MEDIUM");
    }
  });
});

describe("dashboard threshold validation", () => {
  it("enforces ordered green and amber thresholds on create and update", () => {
    expect(dashboardThresholdCreateSchema.safeParse({
      metric: "SLA Compliance",
      greenThreshold: 95,
      amberThreshold: 85,
    }).success).toBe(true);
    expect(dashboardThresholdCreateSchema.safeParse({
      metric: "SLA Compliance",
      greenThreshold: 80,
      amberThreshold: 90,
    }).success).toBe(false);
    expect(dashboardThresholdUpdateSchema.safeParse({
      greenThreshold: 80,
      amberThreshold: 90,
    }).success).toBe(false);
    expect(dashboardThresholdUpdateSchema.safeParse({ greenThreshold: 80 }).success).toBe(true);
  });
});
