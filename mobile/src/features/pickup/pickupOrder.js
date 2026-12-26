import { Linking, Platform } from "react-native";
import { toOrderView } from "@chowgo/shared/adapters/order";
import { toLatLng } from "@chowgo/shared/geo";
import { t } from "@chowgo/shared/i18n";

const PICKUP_SEQUENCE = ["pending", "confirmed", "preparing", "ready", "delivered"];

const PICKUP_STEPS = [
  { id: "received", reachedAt: "createdAt", satisfiedBy: "pending" },
  { id: "confirmed", reachedAt: "confirmedAt", satisfiedBy: "confirmed" },
  { id: "preparing", reachedAt: "preparingAt", satisfiedBy: "preparing" },
  { id: "ready", reachedAt: "readyAt", satisfiedBy: "ready" },
  { id: "collected", reachedAt: "collectedAt", satisfiedBy: "delivered" },
];

const OWN_COPY = {
  ready: () => [t("order:pickup.status.ready.label"), t("order:pickup.status.ready.description")],
  delivered: () => [t("order:pickup.status.delivered.label"), t("order:pickup.status.delivered.description")],
};

const STEP_LABEL = {
  received: () => t("order:timeline.received"),
  confirmed: () => t("order:timeline.confirmed"),
  preparing: () => t("order:timeline.preparing"),
  ready: () => t("order:pickup.step.ready.label"),
  collected: () => t("order:pickup.step.collected.label"),
};

export function pickupSteps(raw) {
  const statusIndex = PICKUP_SEQUENCE.indexOf(raw?.status);
  return PICKUP_STEPS.map((step) => {
    const stepIndex = PICKUP_SEQUENCE.indexOf(step.satisfiedBy);
    const at = raw?.[step.reachedAt] || null;
    let state = "upcoming";
    if (raw?.status === "delivered" || statusIndex > stepIndex) state = "complete";
    else if (statusIndex === stepIndex) state = "current";
    if (at && state === "upcoming") state = "complete";
    return {
      id: step.id,
      label: STEP_LABEL[step.id](),
      description: "",
      state,
      at,
    };
  });
}

export function orderView(raw) {
  const view = toOrderView(raw);
  if (!view?.isPickup) return view;
  const [statusLabel, statusDescription] = OWN_COPY[view.status]?.() ?? [view.statusLabel, view.statusDescription];
  return {
    ...view,
    statusLabel,
    statusDescription,
    steps: pickupSteps(raw),
    pickupLocation: pickupLocationOf(raw?.restaurant),
  };
}

export function orderViews(list) {
  if (!Array.isArray(list)) return [];
  return list.map(orderView).filter(Boolean);
}

export function pickupLocationOf(restaurant) {
  if (!restaurant || typeof restaurant !== "object") return null;
  const address = restaurant.address;
  const line =
    typeof address === "string"
      ? address
      : [address?.street, address?.city].filter(Boolean).join(", ");
  return {
    name: restaurant.name ?? null,
    address: line || null,
    position: toLatLng(restaurant.location?.coordinates),
  };
}

export function mapsUrl(position, label) {
  const [lat, lng] = position;
  if (Platform.OS === "ios") {
    const query = label ? `&q=${encodeURIComponent(label)}` : "";
    return `https://maps.apple.com/?ll=${lat},${lng}${query}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function openInMaps(position, label) {
  if (!position) return;
  Linking.openURL(mapsUrl(position, label)).catch(() => {});
}
