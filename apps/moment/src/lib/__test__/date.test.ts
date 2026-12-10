import { describe, expect, it } from "vite-plus/test";
import { fromDatetimeLocal, toDatetimeLocal } from "../date";

describe("datetime-local conversion", () => {
  it("round-trips a local timestamp", () => {
    const local = toDatetimeLocal("2026-05-01T08:30:00.000Z");
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(fromDatetimeLocal(local)).toBe(new Date(local).toISOString());
  });

  it("treats empty and invalid values as missing", () => {
    expect(toDatetimeLocal(null)).toBe("");
    expect(toDatetimeLocal("not a date")).toBe("");
    expect(fromDatetimeLocal("")).toBeNull();
    expect(fromDatetimeLocal("not a date")).toBeNull();
  });
});
