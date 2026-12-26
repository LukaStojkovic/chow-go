import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { PICKUP_LIMITS } from "@chowgo/shared/pickup";
import { errorMessage } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { Toggle } from "@/components/ui/Toggle";
import { usePickupSettings, useSavePickupSettings } from "@/hooks/Restaurants/usePickupSettings";
import { toast } from "@/store/useToastStore";

export function PickupSettingsCard() {
  const { t } = useTranslation(["seller", "errors", "common"]);
  const { data } = usePickupSettings();
  const save = useSavePickupSettings();
  const [enabled, setEnabled] = useState(false);
  const [percent, setPercent] = useState("0");
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!data) return;
    setEnabled(Boolean(data.enabled));
    setPercent(String(data.discountPercent ?? 0));
  }, [data]);

  const dirty = data
    ? enabled !== Boolean(data.enabled) || percent.trim() !== String(data.discountPercent ?? 0)
    : enabled || percent.trim() !== "0";

  function toggle(next) {
    setEnabled(next);
    setError(null);
    if (next && !data?.enabled && Number(percent || 0) === 0) {
      setPercent(String(PICKUP_LIMITS.suggestedDiscountPercent));
    }
  }

  async function submit() {
    const raw = percent.trim();
    const value = raw === "" ? 0 : Number(raw);
    if (!Number.isInteger(value) || value < 0 || value > PICKUP_LIMITS.maxDiscountPercent) {
      setError(t("errors:pickup.settingsInvalid", { max: PICKUP_LIMITS.maxDiscountPercent }));
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({ enabled, discountPercent: value });
      toast.success(t("seller:pickup.settings.saved"));
    } catch (err) {
      setError(errorMessage(err) || t("common:error.saveFailed"));
    }
  }

  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text variant="h3">{t("seller:pickup.settings.title")}</Text>
          <Text variant="caption" tone="muted">
            {t("seller:pickup.settings.description")}
          </Text>
        </View>
        <Toggle value={enabled} onValueChange={toggle} accessibilityLabel={t("seller:pickup.settings.enable")} />
      </View>

      {enabled ? (
        <Input
          label={t("seller:pickup.settings.discount")}
          value={percent}
          onChangeText={(value) => {
            setPercent(value.replace(/[^0-9]/g, ""));
            if (error) setError(null);
          }}
          keyboardType="number-pad"
          maxLength={2}
          hint={t("seller:pickup.settings.discountHint", { max: PICKUP_LIMITS.maxDiscountPercent })}
          error={error}
        />
      ) : error ? (
        <Text variant="body-sm" tone="destructive">
          {error}
        </Text>
      ) : null}

      <Button variant="mint" size="md" disabled={!dirty} loading={save.isPending} onPress={submit}>
        {t("seller:pickup.settings.save")}
      </Button>
    </Card>
  );
}
