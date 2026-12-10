import { describe, expect, it } from "vite-plus/test";
import { formatDate, formatPrice } from "../utils";

describe("haul formatting", () => {
  it("formats prices in yuan and ten-thousands", () => {
    expect(formatPrice(1899)).toBe("¥1899");
    expect(formatPrice(19.9)).toBe("¥19.90");
    expect(formatPrice(20000)).toBe("¥2w");
    expect(formatPrice(12000)).toBe("¥1.2w");
  });

  it("formats purchase dates and keeps invalid input", () => {
    expect(formatDate("2026-05-01T12:00:00")).toBe("2026.05.01");
    expect(formatDate("someday")).toBe("someday");
  });
});
