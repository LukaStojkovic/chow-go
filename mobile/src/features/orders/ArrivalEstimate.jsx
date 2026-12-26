import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Clock } from "lucide-react-native";
import { estimateArrival } from "@chowgo/shared/adapters/order";
import { formatTime } from "@chowgo/shared/format";
import { Text } from "@/components/ui/Text";
import { useNow } from "@/hooks/useNow";
import { useTokens } from "@/theme/useTokens";

export function ArrivalEstimate({ order, routeSeconds = null }) {
  const { t } = useTranslation(["order", "common"]);
  const { color } = useTokens();
  const now = useNow(15000, Boolean(order?.etaAt) || routeSeconds != null);
  const eta = order?.isPickup && order.status === "ready" ? null : estimateArrival(order, { routeSeconds, now });
  if (!eta) return null;
  const pickup = Boolean(order.isPickup);
  const label = pickup ? t("order:pickup.readyLabel") : t("order:eta.label");

  const time = formatTime(eta.at);
  const headline = eta.isLate
    ? t("order:eta.late")
    : eta.minutes === 0
      ? pickup
        ? t("order:pickup.readyNow")
        : t("order:eta.arriving")
      : t("order:eta.minutes", { count: eta.minutes });
  const detail = eta.isLate
    ? t("order:eta.lateHint", { time })
    : [pickup ? t("order:pickup.readyAround", { time }) : t("order:eta.around", { time }), eta.isLive ? t("order:eta.liveHint") : null]
        .filter(Boolean)
        .join(" · ");

  const percent = eta.progress === null ? null : Math.round(eta.progress * 100);

  return (
    <View className="gap-3">
      <View
        className="flex-row items-center gap-3"
        accessible
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${label}: ${headline}. ${detail}`}
      >
        <View
          className={`h-12 w-12 items-center justify-center rounded-full ${eta.isLate ? "bg-tertiary-subtle" : "bg-primary-subtle"}`}
        >
          <Clock size={22} color={eta.isLate ? color.tertiary : color.primary} />
        </View>
        <View className="flex-1">
          <Text variant="caption" tone="muted">
            {label}
          </Text>
          <Text variant="h1" tone={eta.isLate ? "tertiary" : "foreground"} numberOfLines={1}>
            {headline}
          </Text>
          <Text variant="body-sm" tone="muted" numberOfLines={1}>
            {detail}
          </Text>
        </View>
      </View>
      {percent !== null ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={label}
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <View
            className={`h-full rounded-full ${eta.isLate ? "bg-tertiary" : "bg-primary"}`}
            style={{ width: `${percent}%` }}
          />
        </View>
      ) : null}
    </View>
  );
}
