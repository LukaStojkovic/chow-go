import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, RotateCcw } from "lucide-react-native";
import { estimateArrival } from "@chowgo/shared/adapters/order";
import { formatPrice, formatTime } from "@chowgo/shared/format";
import { PressableScale } from "@/components/motion/Pressable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Divider } from "@/components/ui/Section";
import { Text } from "@/components/ui/Text";
import { formatScheduledFor } from "@chowgo/shared/deliveryTime";
import { STATUS_BADGE_TONE, shortStatus } from "./orderStatus";
import { ShoppingBag } from "lucide-react-native";
import { useMotion } from "@/theme/motion";
import { useTokens } from "@/theme/useTokens";

/**
 * One order in the history list.
 *
 * The restaurant name is what you scan for, so it leads. The status is a short
 * pill rather than the adapter's full sentence, and the total sits opposite it
 * where the eye can run down a column of them.
 */
export function OrderCard({ order, onPress, onReorder, isReordering }) {
  const { t } = useTranslation(["order", "common"]);
  const { color, elevation, scheme } = useTokens();
  const motion = useMotion();
  const eta = estimateArrival(order);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${t("order:detail.numbered", { number: order.number })}, ${order.statusLabel}`}
      onPress={onPress}
      haptic="selection"
      scale={motion.press.card}
      style={elevation.subtle[scheme]}
      className="gap-3 rounded-lg bg-card p-4"
    >
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1">
          <Text variant="h3" numberOfLines={1}>
            {order.restaurant?.name ?? t("common:fallback.restaurant")}
          </Text>
          <Text variant="body-sm" tone="muted" numberOfLines={1}>
            {t("common:count.items", { count: order.itemCount })} · {order.placedAtLabel}
          </Text>
        </View>

        <View className="shrink-0 flex-row items-center gap-2">
          <Text variant="price">{formatPrice(order.pricing?.total ?? 0)}</Text>
          <ChevronRight size={17} color={color["muted-foreground"]} />
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <Badge tone={STATUS_BADGE_TONE[order.statusTone] ?? "neutral"} size="sm">
          {shortStatus(order)}
        </Badge>
        {order.isPickup ? (
          <Badge tone="info" size="sm" icon={ShoppingBag}>
            {t("order:pickup.label")}
          </Badge>
        ) : null}
        {order.isScheduled && order.scheduledFor ? (
          <Text variant="label-sm" tone="muted" numberOfLines={1} className="shrink">
            {formatScheduledFor(order.scheduledFor)}
          </Text>
        ) : eta && !eta.isLate ? (
          <Text variant="label-sm" tone="muted">
            {order.isPickup
              ? t("order:pickup.readyAround", { time: formatTime(eta.at) })
              : t("order:eta.around", { time: formatTime(eta.at) })}
          </Text>
        ) : null}
      </View>

      {onReorder ? (
        <>
          <Divider />
          <Button variant="secondary" size="md" loading={isReordering} onPress={onReorder}>
            <View className="flex-row items-center gap-2">
              <RotateCcw size={15} strokeWidth={2.2} color={color.foreground} />
              <Text variant="label">{t("actions.reorder")}</Text>
            </View>
          </Button>
        </>
      ) : null}
    </PressableScale>
  );
}
