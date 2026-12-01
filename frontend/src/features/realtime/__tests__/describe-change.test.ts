import { describeChanges } from "../describe-change";

const event = (kind: "price_changed" | "status_changed", from: string | null, to: string) => ({ id: 1, kind, from_value: from, to_value: to, created_at: "" });

it("describes a price drop and rise", () => {
  expect(describeChanges([event("price_changed", "1100000", "1078000")])).toEqual({
    tone: "down",
    short: "↓ $22,000",
    long: "price dropped to $1,078,000 (-$22,000 (2.0%))",
  });
  expect(describeChanges([event("price_changed", "500000", "525000")])?.tone).toBe("up");
});

it("prefers the status when both changed", () => {
  expect(describeChanges([event("price_changed", "1", "2"), event("status_changed", "active", "sold")])).toMatchObject({
    tone: "status",
    short: "Sold",
    long: "is now sold",
  });
});
