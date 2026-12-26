/**
 * Restaurant view-model adapter.
 *
 * The Restaurant document has no `deliveryFee`, `minOrder`, `promoted` or
 * `priceLevel` field, yet the old UI rendered all four from literals scattered
 * through the components. Everything the product needs that the API does not
 * provide is resolved here, once, and labelled.
 */

import { cuisineLabel } from "../constants.js";
import { t } from "../i18n/index.js";
import { pricingFor } from "./pricing.js";
import { normalizeCurrency } from "../currency.js";
import { WEEK_DAYS, dayLabel, getTodayKey, normalizeSchedule } from "../schedule.js";
import { activeClosure, firstDeliverySlot, schedulingInputs } from "../scheduling.js";
import { addMinutesToEstimate, busyExtraMinutes, pauseState } from "../restaurantStatus.js";
import { pickupSettings } from "../pickup.js";
import { addDays } from "../dateKeys.js";
import { currentLocale, intlLocale } from "../i18n/index.js";

/** @typedef {import("./types").RestaurantView} RestaurantView */
/** @typedef {import("./types").AddressView} AddressView */

/**
 * @param {Object | null | undefined} raw
 * @returns {AddressView | null}
 */
function toAddress(raw) {
  if (!raw) return null;
  const parts = [raw.street, raw.city, raw.zipCode].filter(Boolean);
  return {
    street: raw.street || "",
    city: raw.city || "",
    zipCode: raw.zipCode || null,
    country: raw.country || null,
    oneLine: parts.join(", "),
  };
}

/**
 * @param {Object | null | undefined} raw
 * @returns {import("./types").WeeklySchedule | null}
 */
function toSchedule(raw) {
  if (!raw) return null;
  const normalised = normalizeSchedule(raw);
  const today = getTodayKey();

  return WEEK_DAYS.map(({ key }) => ({
    day: key,
    label: dayLabel(key),
    isOpen: normalised[key].isOpen,
    opens: normalised[key].openingTime,
    closes: normalised[key].closingTime,
    isToday: key === today,
  }));
}

/**
 * Normalise a restaurant document, from any endpoint, into the shape the UI
 * reads. Safe to call with partial projections - the discovery feed only
 * populates name, picture, rating and delivery estimate.
 *
 * @param {Object | null | undefined} raw
 * @returns {RestaurantView | null}
 */
export function toRestaurantView(raw) {
  if (!raw || !raw._id) return null;

  const gallery = Array.isArray(raw.images) ? raw.images.filter(Boolean) : [];
  const isActive = raw.isActive !== false;
  const isOpen = Boolean(raw.isOpenNow);

  /** @type {import("./types").RestaurantAvailability} */
  let availability = "open";
  if (!isActive) availability = "unavailable";
  else if (!isOpen) availability = "closed";

  return {
    id: String(raw._id),
    name: raw.name || t("common:taxonomy.cuisine.fallback"),
    cuisine: cuisineLabel(t, raw.cuisineType),
    cuisineSlug: raw.cuisineType || "",
    description: raw.description || "",
    // `profilePicture` is the logo; `images[0]` is the cover shot. Older
    // screens used the logo for both, which is why hero images looked cropped.
    coverImage: gallery[0] || raw.profilePicture || null,
    logo: raw.profilePicture || gallery[0] || null,
    gallery,
    rating:
      typeof raw.averageRating === "number" && raw.averageRating > 0
        ? raw.averageRating
        : null,
    reviewCount: Number(raw.totalReviews) || 0,
    deliveryEstimate: addMinutesToEstimate(raw.estimatedDeliveryTime || "30-45 min", busyExtraMinutes(raw)),
    busyExtraMinutes: busyExtraMinutes(raw),
    currency: normalizeCurrency(raw.currency),
    // A flat platform fee in the restaurant's currency, not set per restaurant.
    deliveryFee: pricingFor(raw.currency).deliveryFee,
    // No minimum order is modelled or enforced. `null` means "do not render a
    // minimum-order line", never "0".
    minOrder: pricingFor(raw.currency).minimumOrder,
    // Only the /nearby aggregation projects a distance, in metres.
    distance: typeof raw.distance === "number" ? raw.distance : null,
    availability,
    closure: closureView(raw),
    pause: pauseView(raw),
    pickup: pickupSettings(raw),
    orderAhead: availability === "closed" ? orderAheadView(raw) : null,
    isOpen,
    phone: raw.phone || null,
    address: toAddress(raw.address),
    schedule: toSchedule(raw.schedule),
  };
}

/** A closure (holiday, renovation) in force now, with the day it opens again. */
function closureView(raw, now = new Date()) {
  const closure = activeClosure(raw?.closures, now, raw?.timezone);
  return closure ? { from: closure.from, to: closure.to, reason: closure.reason || "", reopensOn: addDays(closure.to, 1) } : null;
}

/** A closed restaurant that still takes orders for later, with its first delivery time. */
function orderAheadView(raw, now = new Date()) {
  const approved = !raw.approvalStatus || raw.approvalStatus === "approved";
  if (!approved || !raw.schedule) return null;
  const slot = firstDeliverySlot(schedulingInputs(raw), now);
  return slot ? { firstSlot: slot.toISOString() } : null;
}

function pauseView(raw, now = new Date()) {
  const pause = pauseState(raw, now);
  return pause ? { until: pause.until ? pause.until.toISOString() : null, reason: pause.reason } : null;
}

function timeLabel(iso) {
  return new Date(iso).toLocaleTimeString(intlLocale(currentLocale()), { hour: "2-digit", minute: "2-digit" });
}

function reopenLabel(key) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(intlLocale(currentLocale()), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/**
 * @param {unknown} list
 * @returns {RestaurantView[]}
 */
export function toRestaurantViews(list) {
  if (!Array.isArray(list)) return [];
  return list.map(toRestaurantView).filter(Boolean);
}

/**
 * Copy explaining why a restaurant cannot be ordered from right now, or `null`
 * when it can. Drives both the card badge and the disabled add-to-basket
 * controls, so the two can never disagree.
 *
 * @param {RestaurantView | null} restaurant
 * @returns {string | null}
 */
export function unavailableReason(restaurant) {
  if (!restaurant) return null;
  if (restaurant.availability === "unavailable") {
    return t("restaurant:availability.notAccepting");
  }
  if (restaurant.availability === "closed") {
    if (restaurant.pause) {
      return restaurant.pause.until
        ? t("restaurant:availability.pausedUntil", { time: timeLabel(restaurant.pause.until) })
        : t("restaurant:availability.paused");
    }
    if (restaurant.closure) {
      const date = reopenLabel(restaurant.closure.reopensOn);
      return restaurant.closure.reason
        ? t("restaurant:availability.closedForReason", { date, reason: restaurant.closure.reason })
        : t("restaurant:availability.closedUntilDate", { date });
    }
    const todayEntry = restaurant.schedule?.find((day) => day.isToday);
    if (todayEntry?.isOpen) {
      return t("restaurant:availability.closedUntil", { time: todayEntry.opens });
    }
    return t("restaurant:availability.closedNoSlot");
  }
  return null;
}
