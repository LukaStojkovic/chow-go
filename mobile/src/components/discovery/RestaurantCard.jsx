import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Image } from "expo-image";
import { Heart, Star } from "lucide-react-native";
import { formatDistance, formatFee, formatRating } from "@chowgo/shared/format";
import { unavailableReason } from "@chowgo/shared/adapters/restaurant";
import { PressableScale } from "@/components/motion/Pressable";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useMotion } from "@/theme/motion";
import { useTokens } from "@/theme/useTokens";
import { cloudinaryUrl } from "@chowgo/shared/image";

/**
 * A restaurant in a feed.
 *
 * There is deliberately no card: the photograph carries its own rounded
 * corners and the type sits directly on the page. A white panel behind every
 * item adds a border, a shadow and eight points of padding to say something the
 * spacing already says, and twenty of them down a feed is what makes a list
 * look busy.
 *
 * Two lines of metadata, both truncated. Everything here is optional at the API
 * level, so the meta line is assembled from whatever actually exists rather
 * than rendering empty separators.
 */
export function RestaurantCard({ restaurant, onPress, isFavourite, onToggleFavourite, className }) {
  const { t } = useTranslation(["restaurant", "common"]);
  const { color } = useTokens();
  const motion = useMotion();
  const closed = restaurant.availability !== "open";
  const paused = restaurant.availability === "closed" && Boolean(restaurant.pause);
  const orderAhead = restaurant.availability === "closed" && !paused && Boolean(restaurant.orderAhead);
  const busy = !closed && restaurant.busyExtraMinutes > 0;
  const closedLabel =
    restaurant.availability === "unavailable"
      ? t("restaurant:availability.unavailable")
      : paused
        ? unavailableReason(restaurant)
        : orderAhead
          ? t("restaurant:availability.preorderShort")
          : t("restaurant:availability.closedNow");

  const meta = [restaurant.cuisine, formatDistance(restaurant.distance)]
    .filter(Boolean)
    .join(" · ");
  const delivery = [restaurant.deliveryEstimate, `${formatFee(restaurant.deliveryFee)} delivery`]
    .filter(Boolean)
    .join(" · ");

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={restaurant.name}
      onPress={onPress}
      haptic="selection"
      scale={motion.press.card}
      className={cn("gap-3", className)}
    >
      <View className="aspect-[16/10] overflow-hidden rounded-lg bg-muted">
        {restaurant.coverImage ? (
          <Image
            source={cloudinaryUrl(restaurant.coverImage, { width: 1080 })}
            style={{ flex: 1 }}
            contentFit="cover"
            transition={400}
            cachePolicy="memory-disk"
          />
        ) : null}

        {onToggleFavourite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isFavourite
                ? t("restaurant:favourites.removeShort")
                : t("restaurant:favourites.saveShort")
            }
            onPress={onToggleFavourite}
            hitSlop={12}
            className="absolute right-3 top-3 h-9 w-9 items-center justify-center rounded-full bg-black/35 active:opacity-70"
          >
            <Heart
              size={17}
              strokeWidth={2.2}
              color={color["scrim-foreground"]}
              fill={isFavourite ? color["scrim-foreground"] : "transparent"}
            />
          </Pressable>
        ) : null}

        {closed ? (
          <View
            className={cn(
              "absolute inset-0 items-center justify-center px-6",
              restaurant.availability === "unavailable"
                ? "bg-black/50"
                : orderAhead
                  ? "bg-black/15"
                  : "bg-black/35",
            )}
          >
            <View className={cn("rounded-full px-3.5 py-1.5", orderAhead ? "bg-tertiary" : "bg-card")}>
              <Text
                variant="label-sm"
                numberOfLines={2}
                className={cn("text-center", orderAhead && "text-tertiary-foreground")}
              >
                {closedLabel}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <View className="gap-1">
        {/* The name shrinks and truncates; the rating never does. A rating that
            wraps onto its own line is worse than a clipped restaurant name. */}
        <View className="flex-row items-center gap-2">
          <Text variant="h3" numberOfLines={1} className="flex-1">
            {restaurant.name}
          </Text>
          {restaurant.rating ? (
            <View className="shrink-0 flex-row items-center gap-1">
              <Star size={13} color={color.rating} fill={color.rating} />
              <Text variant="label-sm">{formatRating(restaurant.rating)}</Text>
            </View>
          ) : null}
        </View>

        {meta ? (
          <Text variant="body-sm" tone="muted" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}

        <View className="flex-row items-center gap-2">
          <Text variant="body-sm" tone="muted" numberOfLines={1} className="shrink">
            {delivery}
          </Text>
          {restaurant.pickup?.enabled ? (
            <Text variant="label-sm" tone="info" numberOfLines={1} className="shrink-0">
              {restaurant.pickup.discountPercent > 0
                ? t("restaurant:pickup.badgeDiscount", { percent: restaurant.pickup.discountPercent })
                : t("restaurant:pickup.badge")}
            </Text>
          ) : null}
          {busy ? (
            <Text
              variant="label-sm"
              tone="warning"
              accessibilityLabel={t("restaurant:screen.busyHint")}
              className="shrink-0"
            >
              {t("restaurant:screen.busy")}
            </Text>
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
}
