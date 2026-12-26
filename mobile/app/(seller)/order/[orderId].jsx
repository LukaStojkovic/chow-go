import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { formatPrice } from "@chowgo/shared/format";
import { errorMessage } from "@/api/client";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Skeleton } from "@/components/feedback/Skeleton";
import { AlertTriangle, ShoppingBag } from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

import { Card, Inset } from "@/components/ui/Card";
import { Screen, ScreenHeader } from "@/components/ui/Screen";
import { Divider } from "@/components/ui/Section";
import { Text } from "@/components/ui/Text";
import { shortStatus } from "@/features/orders/orderStatus";
import { RejectOrderPrompt } from "@/features/seller/RejectOrderPrompt";
import { ScheduledFor } from "@/features/orders/ScheduledFor";
import { orderView } from "@/features/pickup/pickupOrder";
import { useCancelRestaurantOrder, useMarkCollected, useRejectOrder } from "@/hooks/SellerOrders/useSellerOrders";
import { getRestaurantOrderById } from "@/services/apiRestaurantOrder";
import { toast } from "@/store/useToastStore";
import { useTokens } from "@/theme/useTokens";

// The restaurant may pull an order until a courier has it.
const CANCELLABLE = ["confirmed", "preparing", "ready"];

export default function SellerOrderDetail() {
  const { t } = useTranslation(["seller", "profile", "order", "basket", "common"]);
  const { orderId } = useLocalSearchParams();
  const cancel = useCancelRestaurantOrder();
  const reject = useRejectOrder();
  const collect = useMarkCollected();
  const [cancelling, setCancelling] = useState(false);
  const { color } = useTokens();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["restaurantOrder", orderId],
    queryFn: () => getRestaurantOrderById(orderId),
    enabled: Boolean(orderId),
  });

  if (isLoading) {
    return (
      <Screen>
        <ScreenHeader title={t("order:detail.title")} />
        <View className="gap-4 px-5">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </View>
      </Screen>
    );
  }

  if (isError || !data) {
    return (
      <Screen>
        <ScreenHeader title={t("order:detail.title")} />
        <EmptyState
          tone="danger"
          title={t("order:detail.error.title")}
          description={t("common:error.networkDescription")}
          actionLabel={t("common:actions.retry")}
          onAction={refetch}
        />
      </Screen>
    );
  }

  const order = orderView(data);
  const collectable = order.isPickup && order.status === "ready";

  async function markCollected() {
    try {
      await collect.mutateAsync({ orderId });
      toast.success(t("seller:pickup.collected"));
    } catch (error) {
      toast.error(t("seller:pickup.collectFailed"), { description: errorMessage(error) });
    }
  }
  const rejectable = order.status === "scheduled";
  const pulling = rejectable ? reject : cancel;

  return (
    <Screen edges={["top", "bottom"]}>
      <ScreenHeader title={`#${order.number}`} subtitle={order.placedAtLabel} />

      <ScrollView contentContainerClassName="gap-3 px-5 pb-8" showsVerticalScrollIndicator={false}>
        <Card className="flex-row items-center gap-3">
          <View className="flex-1">
            <Text variant="h3" numberOfLines={1}>
              {shortStatus(order)}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {t("common:count.items", { count: order.itemCount })}
            </Text>
          </View>
          <Text variant="price-lg">{formatPrice(order.pricing?.total ?? 0)}</Text>
        </Card>

        {order.isPickup ? (
          <Card className="gap-3">
            <View className="flex-row items-center gap-3">
              <Badge tone="info" icon={ShoppingBag}>
                {t("seller:pickup.badge")}
              </Badge>
              <Text variant="body-sm" tone="muted" className="flex-1" numberOfLines={2}>
                {t("order:pickup.payAtCounter")}
              </Text>
            </View>
            {order.pickupCode ? (
              <View className="items-center rounded-md bg-primary-subtle py-3">
                <Text variant="caption" tone="muted">
                  {t("order:pickup.code")}
                </Text>
                <Text variant="price-xl" tone="primary">
                  {order.pickupCode}
                </Text>
              </View>
            ) : null}
            {collectable ? (
              <Button size="lg" fullWidth loading={collect.isPending} onPress={markCollected}>
                {t("seller:pickup.markCollected")}
              </Button>
            ) : null}
          </Card>
        ) : null}

        {order.isScheduled ? (
          <Card>
            <ScheduledFor order={order} prepMinutes={data.estimatedPreparationTime} />
          </Card>
        ) : null}

        <Card className="gap-3">
          {order.items.map((line, index) => (
            <View key={line.id}>
              {index > 0 ? <Divider className="mb-3" /> : null}
              <View className="flex-row items-start gap-3">
                <View className="rounded-xs bg-primary-subtle px-2 py-1">
                  <Text variant="label-sm" tone="primary">
                    {line.quantity}×
                  </Text>
                </View>
                <View className="flex-1">
                  <Text variant="body-lg" numberOfLines={2}>
                    {line.name}
                  </Text>
                  {line.optionsLabel ? (
                    <Text variant="body-sm" tone="muted">
                      {line.optionsLabel}
                    </Text>
                  ) : null}
                </View>
                <Text variant="price">{formatPrice(line.lineTotal)}</Text>
              </View>
              {line.notes ? (
                <Inset tone="warning" className="mt-2 flex-row items-center gap-2 p-2.5">
                  <AlertTriangle size={13} color={color.warning} />
                  <Text variant="caption" className="flex-1 text-warning">
                    {line.notes}
                  </Text>
                </Inset>
              ) : null}
            </View>
          ))}

          <Divider />

          <View className="flex-row items-center justify-between">
            <Text variant="h3">{t("basket:summary.total")}</Text>
            <View className="flex-row items-center gap-2">
              <Badge tone="neutral" size="sm">
                {order.paymentMethodLabel}
              </Badge>
              <Text variant="price-lg">{formatPrice(order.pricing?.total ?? 0)}</Text>
            </View>
          </View>
        </Card>

        {data.customerNotes ? (
          <Card className="flex-row items-start gap-3">
            <View className="flex-1">
              <Text variant="caption" tone="muted">
                {t("orders.customerNotes")}
              </Text>
              <Text variant="body" numberOfLines={4}>
                {data.customerNotes}
              </Text>
            </View>
          </Card>
        ) : null}

        {order.isPickup ? null : (
        <Card className="gap-3">
          <View className="flex-row items-start gap-3">
            <View className="flex-1">
              <Text variant="caption" tone="muted">
                {t("profile:delivery.deliverTo")}
              </Text>
              <Text variant="body" numberOfLines={3}>
                {data.deliveryAddressSnapshot?.fullAddress ?? "—"}
              </Text>
            </View>
          </View>

          {order.courier ? (
            <>
              <Divider />
              <View className="flex-row items-center gap-3">
                <View className="flex-1">
                  <Text variant="caption" tone="muted">
                    {t("order:tracking.courierHeading")}
                  </Text>
                  <Text variant="body" numberOfLines={1}>
                    {order.courier.name}
                  </Text>
                </View>
              </View>
            </>
          ) : null}
        </Card>
        )}

        {rejectable ? (
          <Button
            variant="outline"
            size="lg"
            fullWidth
            className="mt-2"
            onPress={() => setCancelling(true)}
          >
            <Text variant="label" tone="destructive">
              {t("orders.actions.reject")}
            </Text>
          </Button>
        ) : CANCELLABLE.includes(order.status) ? (
          <Button
            variant="outline"
            size="lg"
            fullWidth
            className="mt-2"
            onPress={() => setCancelling(true)}
          >
            <Text variant="label" tone="destructive">
              {t("orders.actions.cancel")}
            </Text>
          </Button>
        ) : null}
      </ScrollView>

      <RejectOrderPrompt
        visible={cancelling}
        isPending={pulling.isPending}
        onCancel={() => setCancelling(false)}
        onConfirm={async (reason) => {
          try {
            await pulling.mutateAsync({ orderId, reason });
            setCancelling(false);
            toast.info(rejectable ? t("seller:orders.rejected") : t("order:detail.cancelled"));
            router.back();
          } catch (error) {
            toast.error(rejectable ? t("seller:orders.rejectFailed") : t("order:detail.cancelFailed"), {
              description: errorMessage(error),
            });
          }
        }}
      />
    </Screen>
  );
}
