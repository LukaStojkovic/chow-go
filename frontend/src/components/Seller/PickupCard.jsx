import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShoppingBag } from "lucide-react";
import { PICKUP_LIMITS, normalizePickupSettings } from "@chowgo/shared/pickup";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { InlineError } from "@/components/common/StateViews";
import { useSavePickup, useSellerPickup } from "@/hooks/SellerReports/useSellerReports";
import { apiErrorMessage } from "@/lib/apiError";

const max = PICKUP_LIMITS.maxDiscountPercent;

export function PickupCard() {
  const { t } = useTranslation(["seller", "errors"]);
  const query = useSellerPickup();
  const save = useSavePickup();
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(null);

  const saved = query.data ?? { enabled: false, discountPercent: 0 };
  const values = draft ?? { enabled: saved.enabled, discountPercent: String(saved.discountPercent) };
  const isDirty =
    draft !== null && (draft.enabled !== saved.enabled || Number(draft.discountPercent) !== saved.discountPercent);

  const update = (patch) => {
    setError(null);
    setDraft({ ...values, ...patch });
  };

  const toggle = (enabled) => {
    const suggest = enabled && !saved.enabled && Number(values.discountPercent || 0) === 0;
    update({ enabled, ...(suggest ? { discountPercent: String(PICKUP_LIMITS.suggestedDiscountPercent) } : {}) });
  };

  const submit = (event) => {
    event.preventDefault();
    const raw = values.discountPercent === "" ? 0 : Number(values.discountPercent);
    const result = normalizePickupSettings({ enabled: values.enabled, discountPercent: raw });
    if (result.error) {
      setError(t("errors:pickup.settingsInvalid", { max }));
      return;
    }
    save.mutate(result.settings, {
      onSuccess: () => setDraft(null),
      onError: (err) => setError(apiErrorMessage(err)),
    });
  };

  return (
    <Card>
      <CardHeader>
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <ShoppingBag className="size-5" aria-hidden="true" />
          {t("pickup.settings.title")}
        </h3>
        <CardDescription className="text-sm text-muted-foreground mt-1">
          {t("pickup.settings.description")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {query.isError ? (
          <InlineError message={t("pickup.settings.loadFailed")} onRetry={() => query.refetch()} />
        ) : (
          <form className="space-y-4" onSubmit={submit} noValidate>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="pickup-enabled">{t("pickup.settings.enable")}</Label>
              <Switch
                id="pickup-enabled"
                checked={values.enabled}
                disabled={query.isLoading}
                onCheckedChange={toggle}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pickup-discount">{t("pickup.settings.discount")}</Label>
              <Input
                id="pickup-discount"
                type="number"
                inputMode="numeric"
                min="0"
                max={max}
                step="1"
                className="w-28"
                value={values.discountPercent}
                disabled={!values.enabled || query.isLoading}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "pickup-discount-hint pickup-error" : "pickup-discount-hint"}
                onChange={(event) => update({ discountPercent: event.target.value })}
              />
              <p id="pickup-discount-hint" className="text-xs text-muted-foreground">
                {t("pickup.settings.discountHint", { max })}
              </p>
            </div>

            {error && (
              <p id="pickup-error" role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" disabled={!isDirty} isLoading={save.isPending}>
              {t("pickup.settings.save")}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
