export type BookingStatus = "pending" | "approved";

export function bookingOverlapFilter(
  organizationId: unknown,
  equipmentId: unknown,
  startAt: Date,
  endAt: Date,
  excludeBookingId?: string,
  statuses: BookingStatus[] = ["pending", "approved"]
) {
  return {
    organizationId,
    equipmentId,
    status: { $in: statuses },
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
    ...(excludeBookingId ? { _id: { $ne: excludeBookingId } } : {})
  };
}

export function isTransactionUnavailable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; codeName?: unknown; message?: unknown };
  if (candidate.code === 20 || candidate.codeName === "IllegalOperation") return true;
  return typeof candidate.message === "string" &&
    /transaction numbers are only allowed|does not support transactions|transactions are not supported/i.test(candidate.message);
}
