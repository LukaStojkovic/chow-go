import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { LogIn, Receipt } from "lucide-react-native";
import { ACTIVE_STATUS_FILTER } from "@chowgo/shared/adapters/order";
import { orderViews } from "@/features/pickup/pickupOrder";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Skeleton } from "@/components/feedback/Skeleton";
import { Segmented } from "@/components/ui/Chip";
import { listGap } from "@/components/ui/ListGap";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/Section";
import { OrderCard } from "@/features/orders/OrderCard";
import { useCustomerOrders } from "@/hooks/Orders/useOrders";
import { useReorder } from "@/hooks/Orders/useReorder";
import { ReplaceBasketPrompt } from "@/features/basket/ReplaceBasketPrompt";
import { useAuthStore } from "@/store/useAuthStore";
import { useRefreshTint } from "@/theme/useRefreshTint";

const TABS = [
  { value: "active", label: "Active" },
  { value: "past", label: "Past" },
];

export default function Orders() {
  const { t } = useTranslation(["order", "restaurant", "basket", "profile", "auth", "errors", "validation", "courier", "common"]);
  const refreshTint = useRefreshTint();
  const authUser = useAuthStore((state) => state.authUser);
  const [tab, setTab] = useState("active");

  const { reorder, reorderingId, conflict, confirmReplace, cancelReplace } = useReorder();
  const query = useCustomerOrders(
    tab === "active" ? { status: ACTIVE_STATUS_FILTER } : { limit: 20 },
  );

  if (!authUser) {
    return (
      <Screen edges={["top"]} className="justify-center">
        <EmptyState
          icon={LogIn}
          title={t("list.guestTitle")}
          description={t("list.guestDescription")}
          actionLabel={t("auth:login.submit")}
          onAction={() => router.push("/(auth)/login")}
        />
      </Screen>
    );
  }

  const orders = orderViews(query.data?.orders ?? []);
  const visible =
    tab === "active" ? orders : orders.filter((order) => order.lifecycle !== "active");

  return (
    <Screen edges={["top"]}>
      <View className="gap-4 px-5 pb-4 pt-2">
        <SectionHeader
          title={t("list.title")}
          size="lg"
          subtitle={
            tab === "active" ? t("rating.activeHeading") : t("rating.pastHeading")
          }
        />
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </View>

      <FlashList
        data={visible}
        keyExtractor={(order) => order.id}
        contentContainerClassName="px-5 pb-44"
        ItemSeparatorComponent={listGap(3)}
        extraData={reorderingId}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            {...refreshTint}
            refreshing={query.isRefetching}
            onRefresh={query.refetch}
          />
        }
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            onPress={() => router.push(`/(customer)/order/${item.id}`)}
            onReorder={
              item.canReorder
                ? () => reorder(query.data.orders.find((o) => String(o._id) === item.id))
                : undefined
            }
            isReordering={reorderingId === item.id}
          />
        )}
        ListEmptyComponent={
          query.isLoading ? (
            <View className="gap-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-32 w-full rounded-lg" />
              ))}
            </View>
          ) : (
            <EmptyState
              icon={Receipt}
              title={tab === "active" ? t("rating.emptyActive") : t("rating.emptyPast")}
              description={
                tab === "active" ? t("rating.emptyActiveHint") : t("rating.emptyPastHint")
              }
              actionLabel={tab === "active" ? t("list.empty.active.action") : undefined}
              onAction={tab === "active" ? () => router.push("/(customer)/(tabs)") : undefined}
            />
          )
        }
      />

      <ReplaceBasketPrompt
        visible={Boolean(conflict)}
        currentRestaurantName={conflict?.currentRestaurantName}
        onConfirm={confirmReplace}
        onCancel={cancelReplace}
      />
    </Screen>
  );
}
