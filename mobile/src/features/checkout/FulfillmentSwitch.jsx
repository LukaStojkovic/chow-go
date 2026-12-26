import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Bike, ShoppingBag } from "lucide-react-native";
import { ModePill } from "./DeliveryTimePicker";

export function FulfillmentSwitch({ value, onChange, discountPercent = 0 }) {
  const { t } = useTranslation(["basket"]);
  const pickupLabel =
    discountPercent > 0
      ? `${t("basket:pickup.pickup")} ${t("basket:pickup.discountBadge", { percent: discountPercent })}`
      : t("basket:pickup.pickup");

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("basket:pickup.legend")} className="flex-row gap-2">
      <ModePill
        label={t("basket:pickup.delivery")}
        icon={Bike}
        selected={value === "delivery"}
        onPress={() => onChange("delivery")}
      />
      <ModePill
        label={pickupLabel}
        icon={ShoppingBag}
        selected={value === "pickup"}
        onPress={() => onChange("pickup")}
      />
    </View>
  );
}
