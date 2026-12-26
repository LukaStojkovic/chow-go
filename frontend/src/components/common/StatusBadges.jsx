/**
 * Status badges.
 *
 * Each of these pairs a colour with a word. Colour alone never carries the
 * meaning - "Closed" is legible in greyscale, and a screen reader gets the
 * same sentence a sighted user reads.
 */

import { CircleCheck, CircleX, Clock, ShoppingBag, Tag, Truck, UtensilsCrossed } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { statusMeta } from "@chowgo/shared/adapters/order";
import { pickupStatusText } from "@/features/orders/pickup";

/** Order status -> badge variant. Tones come from the adapter, not from here. */
const TONE_TO_VARIANT = {
  primary: "primary",
  info: "info",
  success: "success",
  warning: "warning",
  destructive: "destructive",
};

const STATUS_ICON = {
  pending: Clock,
  confirmed: CircleCheck,
  preparing: UtensilsCrossed,
  ready: UtensilsCrossed,
  assigned: Truck,
  picked_up: Truck,
  in_transit: Truck,
  delivered: CircleCheck,
  cancelled: CircleX,
  rejected: CircleX,
};

/**
 * @param {Object} props
 * @param {string} props.status Raw order status from the API.
 * @param {"sm"|"md"|"lg"} [props.size]
 * @param {boolean} [props.withIcon]
 */
export function OrderStatusBadge({ status, size = "md", withIcon = true, isPickup = false, className }) {
  // `useTranslation` is called for its re-render on language change; the copy
  // itself comes from the adapter so a badge and a timeline node cannot differ.
  useTranslation("order");
  const meta = statusMeta(status);
  const label = (isPickup && pickupStatusText(status)?.label) || meta.label;
  const Icon = STATUS_ICON[status] || Clock;

  return (
    <Badge variant={TONE_TO_VARIANT[meta.tone] || "default"} size={size} className={className}>
      {withIcon && <Icon aria-hidden="true" />}
      {label}
    </Badge>
  );
}

/**
 * Whether a restaurant can be ordered from right now.
 *
 * @param {Object} props
 * @param {import("@chowgo/shared/adapters/types").RestaurantAvailability} props.availability
 * @param {"onCard"|"inline"} [props.placement] `onCard` sits over a photo.
 */
export function AvailabilityBadge({ availability, placement = "inline", size = "md", className }) {
  const { t } = useTranslation("restaurant");

  if (availability === "open") {
    if (placement === "onCard") return null; // Open is the default; no badge needed.
    return (
      <Badge variant="success" size={size} className={className}>
        {t("availability.open")}
      </Badge>
    );
  }

  const label =
    availability === "unavailable"
      ? t("availability.unavailable")
      : t("availability.closed");

  return (
    <Badge
      variant={placement === "onCard" ? "overlay" : "muted"}
      size={size}
      className={cn(placement === "onCard" && "text-foreground", className)}
    >
      {label}
    </Badge>
  );
}

/** Marks a dish the kitchen has switched off. */
export function SoldOutBadge({ size = "md", className }) {
  const { t } = useTranslation("restaurant");

  return (
    <Badge variant="muted" size={size} className={className}>
      {t("menu.soldOut")}
    </Badge>
  );
}

/**
 * A live discount on a dish.
 *
 * The percentage is the headline because it is what people compare; the
 * seller's own label ("Weekend deal") rides alongside it when they wrote one.
 * Never rendered from colour alone - the number is the message.
 *
 * @param {Object} props
 * @param {number} props.percent Whole percent off. Renders nothing at 0.
 * @param {string | null} [props.label] Optional seller copy.
 * @param {"sm"|"md"|"lg"} [props.size]
 */
export function PromoBadge({ percent, label, size = "md", className }) {
  const { t } = useTranslation("restaurant");

  if (!percent) return null;

  return (
    <Badge variant="promo" size={size} className={className}>
      <Tag aria-hidden="true" />
      <span className="sr-only">{t("promotions.srPrefix")} </span>
      {label ? `${label} · -${percent}%` : `-${percent}%`}
    </Badge>
  );
}

/**
 * @param {Object} props
 * @param {{ enabled: boolean, discountPercent: number } | null | undefined} props.pickup
 * @param {"sm"|"md"|"lg"} [props.size]
 */
export function PickupBadge({ pickup, size = "md", variant = "outline", className }) {
  const { t } = useTranslation("restaurant");
  if (!pickup?.enabled) return null;
  const percent = pickup.discountPercent > 0 ? pickup.discountPercent : 0;

  return (
    <Badge
      variant={variant}
      size={size}
      className={className}
      title={percent ? t("pickup.a11yDiscount", { percent }) : t("pickup.a11y")}
    >
      <ShoppingBag aria-hidden="true" />
      <span aria-hidden="true">{percent ? t("pickup.badgeDiscount", { percent }) : t("pickup.badge")}</span>
      <span className="sr-only">{percent ? t("pickup.a11yDiscount", { percent }) : t("pickup.a11y")}</span>
    </Badge>
  );
}
