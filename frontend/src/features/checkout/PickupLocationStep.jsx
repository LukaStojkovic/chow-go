import { useTranslation } from "react-i18next";
import { Navigation, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { directionsUrl } from "@/features/orders/pickup";
import { CheckoutSection } from "./CheckoutSection";

/**
 * @param {Object} props
 * @param {number} props.step
 * @param {Object | null} props.restaurant Raw cart restaurant document.
 */
export function PickupLocationStep({ step, restaurant }) {
  const { t } = useTranslation("basket");
  const address = [restaurant?.address?.street, restaurant?.address?.city].filter(Boolean).join(", ");
  const url = directionsUrl({ coordinates: restaurant?.location?.coordinates, address });

  return (
    <CheckoutSection step={step} title={t("pickup.collectFrom")} description={t("pickup.collectFromDescription")} isComplete>
      <div className="border-border bg-card flex items-start gap-3 rounded-md border p-3">
        <Store className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-label">{restaurant?.name}</p>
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
    </CheckoutSection>
  );
}
