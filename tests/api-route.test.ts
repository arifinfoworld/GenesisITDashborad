import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePermission } from "../src/lib/api/http";
import { prisma } from "../src/lib/prisma";
import { GET as getTickets } from "../src/app/api/tickets/route";

vi.mock("../src/lib/prisma", () => ({
  prisma: {
    ticket: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock("../src/lib/api/http", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/lib/api/http")>();
  return {
    ...actual,
    requirePermission: vi.fn(),
  };
});

describe("GET /api/tickets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requirePermission).mockResolvedValue({
      authorized: true,
      principal: {
        id: "user-admin",
        email: "admin@example.com",
        name: "Alex Morgan",
        role: "Admin",
        departmentId: "dept-it",
        permissions: ["*"],
      },
    });
    vi.mocked(prisma.ticket.findMany).mockResolvedValue([]);
    vi.mocked(prisma.ticket.count).mockResolvedValue(0);
  });

  it("returns a paginated ticket collection", async () => {
    const response = await getTickets(
      new NextRequest("http://localhost/api/tickets?page=2&pageSize=10&priority=HIGH"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: [],
      pagination: { page: 2, pageSize: 10, total: 0, pageCount: 0 },
    });
    expect(prisma.ticket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10, where: { priority: "HIGH" } }),
    );
  });

  it("returns 400 for invalid query filters without querying the database", async () => {
    const response = await getTickets(
      new NextRequest("http://localhost/api/tickets?pageSize=500&status=UNKNOWN"),
    );

    expect(response.status).toBe(400);
    expect(prisma.ticket.findMany).not.toHaveBeenCalled();
    expect(prisma.ticket.count).not.toHaveBeenCalled();
  });
});
