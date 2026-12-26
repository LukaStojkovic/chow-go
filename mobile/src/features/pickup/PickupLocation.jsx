import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Navigation, Store } from "lucide-react-native";
import { Map, MapMarker, toRegion } from "@/components/map/Map";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useTokens } from "@/theme/useTokens";
import { openInMaps } from "./pickupOrder";

export function PickupLocation({ location, title, showMap = true }) {
  const { t } = useTranslation(["basket", "common"]);
  const { color } = useTokens();
  if (!location) return null;

  return (
    <View className="gap-3">
      <View className="flex-row items-start gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-subtle">
          <Store size={18} color={color.primary} />
        </View>
        <View className="flex-1">
          <Text variant="caption" tone="muted">
            {title ?? t("basket:pickup.collectFrom")}
          </Text>
          <Text variant="label" numberOfLines={1}>
            {location.name ?? t("common:fallback.restaurant")}
          </Text>
          {location.address ? (
            <Text variant="body-sm" tone="muted" numberOfLines={2}>
              {location.address}
            </Text>
          ) : null}
        </View>
      </View>

      {showMap && location.position ? (
        <View className="h-36 overflow-hidden rounded-md bg-muted" pointerEvents="none">
          <Map initialRegion={toRegion(location.position, 0.006)} fitTo={[location.position]}>
            <MapMarker id="pickup" position={location.position} title={location.name} />
          </Map>
        </View>
      ) : null}

      {location.position ? (
        <Button variant="mint" size="md" onPress={() => openInMaps(location.position, location.name)}>
          <View className="flex-row items-center gap-2">
            <Navigation size={15} color={color.primary} />
            <Text variant="label" tone="primary">
              {t("basket:pickup.directions")}
            </Text>
          </View>
        </Button>
      ) : null}
    </View>
  );
}

export function PickupCode({ code, compact = false }) {
  const { t } = useTranslation(["order"]);
  if (!code) return null;

  return (
    <View
      className="items-center gap-1 rounded-lg bg-primary-subtle px-4 py-4"
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${t("order:pickup.code")}: ${code.split("").join(" ")}. ${t("order:pickup.codeHint")}`}
    >
      <Text variant="label-sm" tone="muted">
        {t("order:pickup.code")}
      </Text>
      <Text variant={compact ? "price-lg" : "price-xl"} tone="primary" className="tracking-widest">
        {code}
      </Text>
      <Text variant="body-sm" tone="muted" className="text-center">
        {t("order:pickup.codeHint")}
      </Text>
    </View>
  );
}
