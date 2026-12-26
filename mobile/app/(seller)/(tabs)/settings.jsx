import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Check, ImagePlus, Loader, LogOut, MapPin, MessageSquareText, Store, TicketPercent } from "lucide-react-native";
import { normalizeSchedule } from "@chowgo/shared/schedule";
import { errorMessage } from "@/api/client";
import { pickImages } from "@/api/uploads";
import { Skeleton } from "@/components/feedback/Skeleton";
import { Badge } from "@/components/ui/Badge";
import { KeyboardScroll } from "@/components/ui/KeyboardAware";
import { Button } from "@/components/ui/Button";
import { Card, Inset } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { LanguagePicker } from "@/features/settings/LanguagePicker";
import { ConnectGoogle } from "@/features/settings/ConnectGoogle";
import { DownloadMyData } from "@/features/settings/DownloadMyData";

import { Input } from "@/components/ui/Input";
import { Screen } from "@/components/ui/Screen";
import { Divider, SectionHeader } from "@/components/ui/Section";
import { Text } from "@/components/ui/Text";
import { ScheduleEditor } from "@/features/seller/ScheduleEditor";
import { PickupSettingsCard } from "@/features/seller/PickupSettingsCard";
import { useOwnRestaurant, useUpdateRestaurant } from "@/hooks/Restaurants/useOwnRestaurant";
import { useAuthStore } from "@/store/useAuthStore";
import { toast } from "@/store/useToastStore";
import { useTokens } from "@/theme/useTokens";
import { LegalLinks } from "@/features/legal/LegalLinks";

const AUTOSAVE_MS = 1000;

export default function SellerSettings() {
  const { t } = useTranslation(["seller", "profile", "order", "basket", "common"]);
  const { data, isLoading } = useOwnRestaurant();
  const update = useUpdateRestaurant();
  const logout = useAuthStore((state) => state.logout);
  const { color } = useTokens();

  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef(null);
  // Nothing has changed on first render, so the initial hydrate must not
  // trigger a save.
  const dirty = useRef(false);

  useEffect(() => {
    if (!data || draft) return;
    setDraft({
      name: data.name ?? "",
      description: data.description ?? "",
      phone: data.phone ?? "",
      email: data.email ?? "",
      estimatedDeliveryTime: data.estimatedDeliveryTime ?? "",
      schedule: normalizeSchedule(data.schedule),
      address: {
        street: data.address?.street ?? "",
        city: data.address?.city ?? "",
        zipCode: data.address?.zipCode ?? "",
      },
    });
  }, [data, draft]);

  // Editing the address text never moves the pin, and the pin is what
  // couriers and delivery distances use - so say so until the pin moves.
  const [pinStale, setPinStale] = useState(false);
  const pinKey = data?.location?.coordinates?.join(",");
  useEffect(() => {
    setPinStale(false);
  }, [pinKey]);
  const editAddress = (patch) => {
    setPinStale(true);
    edit({ address: { ...draft.address, ...patch } });
  };

  // Debounced autosave, matching the web. A seller adjusting hours should not
  // have to find a save button, and a request per keystroke would be absurd.
  useEffect(() => {
    if (!draft || !dirty.current) return;

    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await update.mutateAsync(draft);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      } catch (error) {
        toast.error(t("common:error.saveFailed"), { description: errorMessage(error) });
      }
    }, AUTOSAVE_MS);

    return () => clearTimeout(timer.current);
  }, [draft]);

  const edit = (patch) => {
    dirty.current = true;
    setDraft((current) => ({ ...current, ...patch }));
  };

  async function changeLogo() {
    const result = await pickImages({ limit: 1 });
    if (result.status === "denied") {
      toast.warning(t("common:error.photoAccess"), {
        description: t("common:error.enableInSettings"),
      });
      return;
    }
    if (!result.images.length) return;

    try {
      await update.mutateAsync({ profilePicture: result.images[0] });
      toast.success(t("seller:settings.logoUpdated"));
    } catch (error) {
      toast.error(t("seller:settings.logoFailed"), { description: errorMessage(error) });
    }
  }

  if (isLoading || !draft) {
    return (
      <Screen edges={["top"]} className="gap-4 p-5">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </Screen>
    );
  }

  return (
    <Screen edges={["top"]}>
      <KeyboardScroll contentContainerClassName="gap-3 px-5 pb-32 pt-2">
        {/* There is no save button - the form autosaves - so this badge is the
              only thing telling the seller their edit landed. */}
        <View className="flex-row items-end justify-between gap-3 pb-1">
          <SectionHeader
            title={t("settings.title")}
            size="lg"
            subtitle={t("settings.shortSubtitle")}
            className="flex-1"
          />

          {update.isPending ? (
            <Badge tone="neutral" icon={Loader} size="sm">
              {t("common:state.saving")}
            </Badge>
          ) : saved ? (
            <Badge tone="mint" icon={Check} size="sm">
              {t("settings.savedShort")}
            </Badge>
          ) : null}
        </View>

        <Card className="flex-row items-center gap-4">
          <View className="h-16 w-16 overflow-hidden rounded-md bg-muted">
            {data?.profilePicture ? (
              <Image source={data.profilePicture} style={{ flex: 1 }} contentFit="cover" />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Store size={22} color={color["muted-foreground"]} />
              </View>
            )}
          </View>
          <View className="flex-1 gap-1">
            <Text variant="h3" numberOfLines={1}>
              {draft.name || t("settings.yourRestaurant")}
            </Text>
            <Text variant="caption" tone="muted">
              {t("settings.logoHint")}
            </Text>
          </View>
          <Button variant="mint" size="sm" onPress={changeLogo}>
            <View className="flex-row items-center gap-1.5">
              <ImagePlus size={15} color={color.primary} />
              <Text variant="label-sm" tone="primary">
                {t("settings.profile.logo")}
              </Text>
            </View>
          </Button>
        </Card>

        <Card className="gap-4">
          <View className="flex-row items-center gap-3">
            <Text variant="h3" className="flex-1">
              {t("settings.storefront")}
            </Text>
          </View>

          <Input
            label={t("settings.profile.name")}
            value={draft.name}
            onChangeText={(name) => edit({ name })}
          />

          <Input
            label={t("settings.profile.description")}
            value={draft.description}
            onChangeText={(description) => edit({ description })}
            multiline
          />

          <Input
            label={t("settings.profile.phone")}
            value={draft.phone}
            onChangeText={(phone) => edit({ phone })}
            keyboardType="phone-pad"
          />

          <Input
            label={t("settings.profile.email")}
            value={draft.email}
            onChangeText={(email) => edit({ email })}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Input
            label={t("settings.delivery.estimate")}
            value={draft.estimatedDeliveryTime}
            onChangeText={(estimatedDeliveryTime) => edit({ estimatedDeliveryTime })}
            placeholder={t("settings.delivery.estimatePlaceholder")}
            hint={t("settings.delivery.estimateShortHint")}
          />
        </Card>

        <Card className="gap-4">
          <Text variant="h3">{t("settings.location.heading")}</Text>

          <Input
            label={t("settings.location.address")}
            value={draft.address.street}
            onChangeText={(street) => editAddress({ street })}
          />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Input
                label={t("settings.location.city")}
                value={draft.address.city}
                onChangeText={(city) => editAddress({ city })}
              />
            </View>
            <View className="w-32">
              <Input
                label={t("settings.location.zip")}
                value={draft.address.zipCode}
                onChangeText={(zipCode) => editAddress({ zipCode })}
                keyboardType="number-pad"
              />
            </View>
          </View>

          {pinStale ? (
            <Inset tone="warning">
              <Text variant="body-sm">{t("settings.location.checkPin")}</Text>
            </Inset>
          ) : null}

          <ListRow
            icon={MapPin}
            title={t("settings.location.pinHeading")}
            subtitle={t("settings.location.pinHint")}
            value={t("settings.location.movePin")}
            onPress={() => router.push("/(seller)/location")}
          />
        </Card>

        <Card className="gap-3">
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <Text variant="h3">{t("settings.hours.heading")}</Text>
              <Text variant="caption" tone="muted">
                {t("settings.hours.allDayHint")}
              </Text>
            </View>
          </View>
          <ScheduleEditor
            schedule={draft.schedule}
            onChangeDay={(day, entry) => edit({ schedule: { ...draft.schedule, [day]: entry } })}
          />
        </Card>

        <PickupSettingsCard />

        <Card className="p-0">
          <View className="px-4">
            <ListRow
              icon={TicketPercent}
              title={t("promo:manage.title")}
              subtitle={t("promo:manage.emptyDescription")}
              onPress={() => router.push("/(seller)/promo-codes")}
            />
            <Divider />
            <ListRow
              icon={MessageSquareText}
              title={t("restaurant:reviews.title")}
              subtitle={t("restaurant:reviews.replyHint")}
              onPress={() => router.push("/(seller)/reviews")}
            />
          </View>
        </Card>

        <LanguagePicker />

        <ConnectGoogle />

        <DownloadMyData />

        <LegalLinks />

        <Button
          variant="outline"
          size="lg"
          fullWidth
          className="mt-2"
          onPress={async () => {
            await logout();
            router.replace("/(auth)/welcome");
          }}
        >
          <View className="flex-row items-center gap-2">
            <LogOut size={17} color={color.destructive} />
            <Text variant="label" tone="destructive">
              {t("profile:logOut.action")}
            </Text>
          </View>
        </Button>
      
        <Button
          variant="ghost"
          size="md"
          fullWidth
          onPress={() => router.push("/delete-account")}
          accessibilityLabel={t("profile:deleteAccount.confirm")}
        >
          <Text variant="caption" tone="muted">
            {t("profile:deleteAccount.confirm")}
          </Text>
        </Button>
      </KeyboardScroll>
    </Screen>
  );
}
