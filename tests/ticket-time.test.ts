import { describe, expect, it } from "vitest";
import { formatSlaCountdown } from "../src/lib/workspace/ticket-time";

describe("formatSlaCountdown", () => {
  it("reports time remaining until the SLA deadline", () => {
    expect(formatSlaCountdown(new Date(3_600_000), 0)).toEqual({
      label: "1h 0m remaining",
      breached: false,
    });
  });

  it("reports when a ticket has exceeded its SLA deadline", () => {
    expect(formatSlaCountdown(new Date(0), 3_600_000)).toEqual({
      label: "Breached by 1h 0m",
      breached: true,
    });
  });

  it("handles absent or invalid deadlines without throwing", () => {
    expect(formatSlaCountdown(null)).toEqual({ label: "No SLA deadline", breached: false });
    expect(formatSlaCountdown("not-a-date")).toEqual({ label: "Invalid SLA deadline", breached: false });
  });
});
