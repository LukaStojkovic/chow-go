import { describe, expect, it } from "vitest";
import { generatePickupCode, normalizePickupSettings, offersPickup, pickupDiscountFor, pickupSettings } from "../src/pickup.js";

describe("pickup", () => {
  it("reads settings with safe defaults", () => {
    expect(pickupSettings(null)).toEqual({ enabled: false, discountPercent: 0 });
    expect(pickupSettings({ pickup: { enabled: true, discountPercent: 55 } })).toEqual({ enabled: true, discountPercent: 30 });
    expect(offersPickup({ pickup: { enabled: true } })).toBe(true);
  });

  it("floors the discount to the cent", () => {
    expect(pickupDiscountFor(1005, 10)).toBe(100.5);
    expect(pickupDiscountFor(9.99, 15)).toBe(1.49);
    expect(pickupDiscountFor(1000, 0)).toBe(0);
  });

  it("validates seller input", () => {
    expect(normalizePickupSettings({ enabled: "true", discountPercent: "10" })).toEqual({ settings: { enabled: true, discountPercent: 10 } });
    expect(normalizePickupSettings({ enabled: false })).toEqual({ settings: { enabled: false, discountPercent: 0 } });
    expect(normalizePickupSettings({ enabled: true, discountPercent: 31 }).error.code).toBe("PICKUP_SETTINGS_INVALID");
    expect(normalizePickupSettings({ enabled: true, discountPercent: 2.5 }).error.code).toBe("PICKUP_SETTINGS_INVALID");
  });

  it("makes a four-digit code", () => {
    expect(generatePickupCode(() => 0)).toBe("1000");
    expect(generatePickupCode(() => 0.9999)).toBe("9999");
  });
});
