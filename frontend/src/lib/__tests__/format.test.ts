import { describePriceChange, formatPrice, formatRelativeDays } from "@/lib/format";

describe("format", () => {
  it("formats whole-dollar AUD prices", () => {
    expect(formatPrice(1250000)).toBe("$1,250,000");
  });

  it("describes a price change with direction and percentage", () => {
    expect(describePriceChange(1_100_000, 1_078_000)).toBe("-$22,000 (2.0%)");
    expect(describePriceChange(500_000, 525_000)).toBe("+$25,000 (5.0%)");
  });

  it("describes listing age", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(formatRelativeDays("2026-12-01T01:00:00Z", now)).toBe("Listed today");
    expect(formatRelativeDays("2026-11-30T11:00:00Z", now)).toBe("Listed yesterday");
    expect(formatRelativeDays("2026-11-21T12:00:00Z", now)).toBe("Listed 10 days ago");
  });
});
