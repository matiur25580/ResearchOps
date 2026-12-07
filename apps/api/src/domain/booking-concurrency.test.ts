import { describe, expect, it } from "vitest";
import { bookingOverlapFilter, isTransactionUnavailable } from "./booking-concurrency.js";

describe("equipment booking concurrency guards", () => {
  it("uses half-open interval overlap semantics and blocks pending plus approved reservations", () => {
    const startAt = new Date("2027-01-10T10:00:00.000Z");
    const endAt = new Date("2027-01-10T11:00:00.000Z");
    expect(bookingOverlapFilter("org", "equipment", startAt, endAt)).toEqual({
      organizationId: "org",
      equipmentId: "equipment",
      status: { $in: ["pending", "approved"] },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt }
    });
  });

  it("can exclude the booking being approved and only consider approved conflicts", () => {
    const startAt = new Date("2027-01-10T10:00:00.000Z");
    const endAt = new Date("2027-01-10T11:00:00.000Z");
    expect(bookingOverlapFilter("org", "equipment", startAt, endAt, "booking-id", ["approved"])).toEqual({
      organizationId: "org",
      equipmentId: "equipment",
      status: { $in: ["approved"] },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt },
      _id: { $ne: "booking-id" }
    });
  });

  it("identifies standalone MongoDB transaction capability errors", () => {
    expect(isTransactionUnavailable({ code: 20, codeName: "IllegalOperation" })).toBe(true);
    expect(isTransactionUnavailable(new Error("Transaction numbers are only allowed on a replica set member or mongos"))).toBe(true);
    expect(isTransactionUnavailable(new Error("network timeout"))).toBe(false);
    expect(isTransactionUnavailable(null)).toBe(false);
  });
});
