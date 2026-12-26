import { fromCents, toCents } from "./money.js";

/**
 * Pickup (takeaway): the customer collects the order at the counter and pays there. No courier,
 * no delivery or priority fee, no tip; the restaurant may fund a percentage discount for it.
 */

export const FULFILLMENT_TYPES = ["delivery", "pickup"];

export const PICKUP_LIMITS = {
  maxDiscountPercent: 30,
  suggestedDiscountPercent: 10,
  // A ready pickup order nobody collects is closed as not collected after this long.
  noShowMinutes: 90,
};

/** The restaurant's pickup settings, with defaults for documents from before pickup existed. */
export function pickupSettings(restaurant) {
  const pickup = restaurant?.pickup ?? {};
  const percent = Number(pickup.discountPercent);
  return {
    enabled: pickup.enabled === true,
    discountPercent: Number.isFinite(percent) ? Math.min(PICKUP_LIMITS.maxDiscountPercent, Math.max(0, Math.round(percent))) : 0,
  };
}

export function offersPickup(restaurant) {
  return pickupSettings(restaurant).enabled;
}

/** The pickup discount on a subtotal, floored to the cent. */
export function pickupDiscountFor(subtotal, percent) {
  const pct = Math.min(PICKUP_LIMITS.maxDiscountPercent, Math.max(0, Number(percent) || 0));
  return fromCents(Math.floor((Math.max(0, toCents(subtotal)) * pct) / 100));
}

/** Validates a seller's pickup settings: `{ settings }` or `{ error: { code, field } }`. */
export function normalizePickupSettings(input = {}) {
  const enabled = input.enabled === true || input.enabled === "true";
  const raw = input.discountPercent === undefined || input.discountPercent === "" ? 0 : Number(input.discountPercent);
  if (!Number.isInteger(raw) || raw < 0 || raw > PICKUP_LIMITS.maxDiscountPercent) {
    return { error: { code: "PICKUP_SETTINGS_INVALID", field: "discountPercent", max: PICKUP_LIMITS.maxDiscountPercent } };
  }
  return { settings: { enabled, discountPercent: raw } };
}

/** A short code the customer shows at the counter. Informative only; nothing checks it. */
export function generatePickupCode(random = Math.random) {
  return String(Math.floor(random() * 9000) + 1000);
}
