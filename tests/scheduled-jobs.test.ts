import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "../src/app/api/scheduled-jobs/run/route";

describe("POST /api/scheduled-jobs/run", () => {
  beforeEach(() => {
    delete process.env.SCHEDULER_SECRET;
  });

  afterEach(() => {
    delete process.env.SCHEDULER_SECRET;
  });

  it("returns an explicit configuration error if the scheduler secret is missing", async () => {
    const response = await POST(new NextRequest("http://localhost/api/scheduled-jobs/run", {
      method: "POST",
    }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "SCHEDULER_NOT_CONFIGURED",
    });
  });

  it("rejects requests with an invalid scheduler secret", async () => {
    process.env.SCHEDULER_SECRET = "a".repeat(32);
    const response = await POST(new NextRequest("http://localhost/api/scheduled-jobs/run", {
      method: "POST",
      headers: { authorization: "Bearer invalid-secret" },
    }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
