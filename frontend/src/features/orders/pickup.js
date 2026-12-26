import { t } from "@chowgo/shared/i18n";
import { PICKUP_LIMITS } from "@chowgo/shared/pickup";

const SEQUENCE = ["pending", "confirmed", "preparing", "ready", "delivered"];

const STEPS = [
  { id: "received", reachedAt: "createdAt", status: "pending", label: () => t("order:step.received.label"), description: () => t("order:step.received.description") },
  { id: "confirmed", reachedAt: "confirmedAt", status: "confirmed", label: () => t("order:step.confirmed.label"), description: () => t("order:step.confirmed.description") },
  { id: "preparing", reachedAt: "preparingAt", status: "preparing", label: () => t("order:step.preparing.label"), description: () => t("order:step.preparing.description") },
  { id: "ready", reachedAt: "readyAt", status: "ready", label: () => t("order:pickup.step.ready.label"), description: () => t("order:pickup.step.ready.description") },
  { id: "collected", reachedAt: "collectedAt", status: "delivered", label: () => t("order:pickup.step.collected.label"), description: () => t("order:pickup.step.collected.description") },
];

export const PICKUP_NOT_COLLECTED_REASON = "Not collected at the counter in time";

export function pickupSteps(raw) {
  const current = SEQUENCE.indexOf(raw?.status);
  return STEPS.map((step) => {
    const index = SEQUENCE.indexOf(step.status);
    const at = raw?.[step.reachedAt] || (step.id === "collected" ? raw?.deliveredAt : null) || null;
    let state = "upcoming";
    if (raw?.status === "delivered" || current > index) state = "complete";
    else if (current === index) state = "current";
    if (at && state === "upcoming") state = "complete";
    return { id: step.id, label: step.label(), description: step.description(), state, at };
  });
}

export function pickupStatusText(status) {
  if (status === "ready") {
    return { label: t("order:pickup.status.ready.label"), description: t("order:pickup.status.ready.description") };
  }
  if (status === "delivered") {
    return { label: t("order:pickup.status.delivered.label"), description: t("order:pickup.status.delivered.description") };
  }
  return null;
}

/** Adds pickup wording and the courier-free timeline to an order view. */
export function withPickupView(view, raw) {
  if (!view?.isPickup) return view;
  const text = pickupStatusText(view.status);
  return {
    ...view,
    ...(text ? { statusLabel: text.label, statusDescription: text.description } : {}),
    courier: null,
    steps: pickupSteps(raw),
  };
}

export function cancellationReasonText(reason) {
  if (reason === PICKUP_NOT_COLLECTED_REASON) return t("order:pickup.notCollected");
  return reason;
}

export const pickupNoShowMinutes = PICKUP_LIMITS.noShowMinutes;

/** A Google Maps directions link, by coordinates when known, else by address. */
export function directionsUrl({ coordinates, address } = {}) {
  const [lng, lat] = Array.isArray(coordinates) ? coordinates : [];
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  if (address) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
  return null;
}
