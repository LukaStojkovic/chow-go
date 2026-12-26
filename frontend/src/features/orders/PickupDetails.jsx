import { useTranslation } from "react-i18next";
import { Navigation, Store } from "lucide-react";

import { formatTime } from "@chowgo/shared/format";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { directionsUrl, pickupNoShowMinutes } from "./pickup";

export function PickupCode({ code, className }) {
  const { t } = useTranslation("order");
  if (!code) return null;
  return (
    <div className={cn("border-primary/30 bg-primary-subtle rounded-md border p-4 text-center", className)}>
      <p className="text-caption text-muted-foreground">{t("pickup.code")}</p>
      <p className="text-display tabular tracking-[0.3em]" aria-label={code.split("").join(" ")}>
        {code}
      </p>
      <p className="text-body-sm text-muted-foreground mt-1">{t("pickup.codeHint")}</p>
    </div>
  );
}

/**
 * @param {Object} props
 * @param {import("@chowgo/shared/adapters/types").OrderView} props.order
 * @param {Object} [props.rawRestaurant] Raw populated restaurant, for coordinates.
 */
export function PickupDetails({ order, rawRestaurant, showCode = true }) {
  const { t } = useTranslation("order");
  const address = order.restaurant?.address?.oneLine || null;
  const url = directionsUrl({ coordinates: rawRestaurant?.location?.coordinates, address });
  const isActive = !order.isTerminal && order.status !== "scheduled";
  const readyAt = order.etaAt ? new Date(order.etaAt) : null;

  return (
    <div className="space-y-3">
      {showCode && !order.isTerminal && <PickupCode code={order.pickupCode} />}

      {isActive && (
        <p className="text-label" role="status">
          {order.status === "ready"
            ? t("pickup.readyNow")
            : readyAt && !Number.isNaN(readyAt.getTime())
              ? t("pickup.readyAround", { time: formatTime(readyAt) })
              : t("pickup.readyLabel")}
        </p>
      )}

      <div className="flex items-start gap-3">
        <Store className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-caption text-muted-foreground">{t("pickup.collectFrom")}</p>
          <p className="text-label">{order.restaurant?.name}</p>
          {address && <p className="text-body-sm text-muted-foreground">{address}</p>}
        </div>
        {url && (
          <Button variant="outline" size="sm" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <Navigation aria-hidden="true" />
              {t("pickup.directions")}
            </a>
          </Button>
        )}
      </div>

      <p className="text-body-sm text-muted-foreground">{t("pickup.payAtCounter")}</p>
      {order.status === "ready" && (
        <p className="text-caption text-muted-foreground">
          {t("pickup.noShowHint", { minutes: pickupNoShowMinutes })}
        </p>
      )}
    </div>
  );
}
