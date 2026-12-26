import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { formatPrice } from "@chowgo/shared/format";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Divider } from "@/components/ui/Section";
import { Text } from "@/components/ui/Text";
import { STATUS_BADGE_TONE, shortStatus } from "@/features/orders/orderStatus";
import { formatScheduledFor } from "@chowgo/shared/deliveryTime";
import { ShoppingBag } from "lucide-react-native";

// The one action the seller can take from here, per status. Anything beyond
// `ready` belongs to the courier, so the card stops offering buttons.
// Keys, not copy: module scope runs before a language is picked.
const NEXT_ACTION = {
  confirmed: { labelKey: "seller:orders.actions.startPreparing", status: "preparing" },
  preparing: { labelKey: "seller:orders.actions.markReady", status: "ready" },
};

/**
 * An order on the seller's board.
 *
 * The number is set in the price face because in a kitchen it is read across a
 * room, off a phone propped against a rail. Everything else is secondary to
 * "which ticket is this".
 */
export function SellerOrderCard({ order, onPress, onAdvance, onOpen, onCollect, isBusy }) {
  const { t } = useTranslation(["courier", "order", "seller", "restaurant", "basket", "profile", "common"]);
  const action = NEXT_ACTION[order.status];
  const needsAttention = order.status === "pending";
  const collectable = order.isPickup && order.status === "ready";

  return (
    <Card className="gap-3.5" elevation={needsAttention ? "raised" : "subtle"}>
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1">
          <Text variant="price-lg" numberOfLines={1}>
            #{order.number}
          </Text>
          <Text variant="body-sm" tone="muted" numberOfLines={1}>
            {t("basket:itemCount", { count: order.itemCount })} · {order.placedAtLabel}
          </Text>
          {order.isScheduled && order.scheduledFor ? (
            <Text variant="label-sm" tone="info" numberOfLines={1}>
              {`${t("order:scheduled.title")} ${formatScheduledFor(order.scheduledFor)}`}
            </Text>
          ) : null}
          {order.isPickup ? (
            <View className="flex-row items-center gap-2 pt-0.5">
              <Badge tone="info" size="sm" icon={ShoppingBag}>
                {t("seller:pickup.badge")}
              </Badge>
              {order.pickupCode ? (
                <Text variant="label" numberOfLines={1}>
                  {t("seller:pickup.code", { code: order.pickupCode })}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>

        <View className="shrink-0 items-end gap-1.5">
          <Text variant="price">{formatPrice(order.pricing?.total ?? 0)}</Text>
          <Badge tone={STATUS_BADGE_TONE[order.statusTone] ?? "neutral"} size="sm">
            {shortStatus(order)}
          </Badge>
        </View>
      </View>

      <Divider />

      <View className="flex-row gap-2.5">
        <Button variant="secondary" size="md" className="flex-1" onPress={onOpen}>
          {t("courier:orders.details")}
        </Button>

        {needsAttention ? (
          <Button size="md" className="flex-1" onPress={onPress}>
            {t("seller:orders.actions.viewDetails")}
          </Button>
        ) : collectable ? (
          <Button
            size="md"
            className="flex-1"
            loading={isBusy}
            onPress={() => (onCollect ? onCollect() : onAdvance?.("collected"))}
          >
            {t("seller:pickup.markCollected")}
          </Button>
        ) : action ? (
          <Button
            size="md"
            className="flex-1"
            loading={isBusy}
            onPress={() => onAdvance(action.status)}
          >
            {t(action.labelKey)}
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
