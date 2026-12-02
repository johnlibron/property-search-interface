import { describePriceChange, formatPrice, formatRelativeDays, propertyTypeLabel } from "@/lib/format";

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

  it("names the filter's property type alongside a category that doesn't say it", () => {
    expect(propertyTypeLabel({ property_type: "land", category: "Residential Lot" })).toBe("Land · Residential Lot");
    expect(propertyTypeLabel({ property_type: "retail", category: "Shop" })).toBe("Retail · Shop");
    expect(propertyTypeLabel({ property_type: "house", category: "Detached House" })).toBe("Detached House");
    expect(propertyTypeLabel({ property_type: "apartment", category: "Apartment" })).toBe("Apartment");
    expect(propertyTypeLabel({ property_type: "office", category: null })).toBe("Office");
  });
});
