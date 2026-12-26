import { useTranslation } from "react-i18next";
import { Bike, ShoppingBag } from "lucide-react";

import { cn } from "@/lib/utils";

function Segment({ value, checked, onSelect, icon: Icon, label, hint, meta }) {
  const id = `fulfillment-${value}`;
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex flex-1 cursor-pointer items-center gap-2.5 rounded-sm px-3 py-2.5",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        "transition-colors duration-(--duration-micro) ease-(--ease-standard)",
        checked ? "bg-card text-foreground shadow-subtle" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <input
        type="radio"
        id={id}
        name="fulfillment"
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        className="sr-only"
      />
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="text-label flex items-center gap-1.5">
          {label}
          {meta && (
            <span className="bg-success-subtle text-success rounded-xs px-1.5 text-caption font-semibold">{meta}</span>
          )}
        </span>
        <span className="text-caption block truncate">{hint}</span>
      </span>
    </label>
  );
}

/**
 * @param {Object} props
 * @param {"delivery" | "pickup"} props.value
 * @param {(value: "delivery" | "pickup") => void} props.onChange
 * @param {number} [props.discountPercent]
 */
export function FulfillmentToggle({ value, onChange, discountPercent = 0 }) {
  const { t } = useTranslation("basket");
  return (
    <fieldset className="bg-muted flex gap-1 rounded-md p-1">
      <legend className="sr-only">{t("pickup.legend")}</legend>
      <Segment
        value="delivery"
        checked={value === "delivery"}
        onSelect={onChange}
        icon={Bike}
        label={t("pickup.delivery")}
        hint={t("pickup.deliveryHint")}
      />
      <Segment
        value="pickup"
        checked={value === "pickup"}
        onSelect={onChange}
        icon={ShoppingBag}
        label={t("pickup.pickup")}
        hint={t("pickup.pickupHint")}
        meta={discountPercent > 0 ? t("pickup.discountBadge", { percent: discountPercent }) : null}
      />
    </fieldset>
  );
}
