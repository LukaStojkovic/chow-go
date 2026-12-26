/**
 * Checkout.
 *
 * A single column of numbered steps with a sticky summary beside it on
 * desktop. Nothing about the price is revealed late: the full breakdown is
 * visible from the moment the page loads and updates as options change.
 */

import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { useTranslation } from "react-i18next";

import { formatDeliveryEstimate, formatPrice } from "@chowgo/shared/format";
import { MAX_ORDER_NOTES, useDeliveryTypes, usePaymentMethods } from "@/lib/constants";
import { toBasketLines } from "@chowgo/shared/adapters/menu";
import { buildPriceBreakdown, pricingFor } from "@chowgo/shared/adapters/pricing";
import { fractionDigitsFor } from "@chowgo/shared/currency";
import { computePromoDiscount } from "@chowgo/shared/promoCode";
import { SCHEDULING } from "@chowgo/shared/scheduling";
import { pickupSettings } from "@chowgo/shared/pickup";
import useCartStore from "@/store/useCartStore";
import { useDeliveryStore } from "@/store/useDeliveryStore";
import { useCreateOrder } from "@/hooks/Orders/useCreateOrder";
import { useNow } from "@/hooks/useNow";
import { slotsFor } from "@chowgo/shared/deliveryTime";

import { ContentShell, PageContainer, StickyActionBar, Stack } from "@/components/layout/primitives";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/StateViews";
import { CheckoutSection, OptionRow } from "@/features/checkout/CheckoutSection";
import { AddressStep } from "@/features/checkout/AddressStep";
import { OrderSummaryCard } from "@/features/checkout/OrderSummaryCard";
import { PromoCodeField } from "@/features/checkout/PromoCodeField";
import { DeliveryTimeStep } from "@/features/checkout/DeliveryTimeStep";
import { FulfillmentToggle } from "@/features/checkout/FulfillmentToggle";
import { PickupLocationStep } from "@/features/checkout/PickupLocationStep";
import { UpsellRail } from "@/components/basket/UpsellRail";
import { LegalConsent } from "@/components/common/LegalConsent";

const FULFILLMENT_KEY = "chowgo:fulfillment:";

function readFulfillment(restaurantId) {
  try {
    return window.sessionStorage.getItem(FULFILLMENT_KEY + restaurantId) === "pickup" ? "pickup" : "delivery";
  } catch {
    return "delivery";
  }
}

function writeFulfillment(restaurantId, value) {
  try {
    window.sessionStorage.setItem(FULFILLMENT_KEY + restaurantId, value);
  } catch {
    // Storage can be unavailable; the choice then lasts only for this page.
  }
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { t } = useTranslation(["basket", "common"]);
  const deliveryTypes = useDeliveryTypes();
  const paymentMethods = usePaymentMethods();
  const { items, totalPrice, restaurant, isLoading, fetchCart } = useCartStore();
  const fees = pricingFor(restaurant?.currency);
  const { selectedDeliveryAddress } = useDeliveryStore();
  const { createOrder, isCreatingOrder } = useCreateOrder();

  const [deliveryType, setDeliveryType] = useState("standard");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [tipAmount, setTipAmount] = useState(0);
  const [customTip, setCustomTip] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [timing, setTiming] = useState("asap");
  const [chosenSlot, setChosenSlot] = useState(null);
  const [scheduleError, setScheduleError] = useState(null);
  const [refreshedAt, setRefreshedAt] = useState(0);
  const [outOfRange, setOutOfRange] = useState(null);
  const [fulfillmentChoices, setFulfillmentChoices] = useState({});
  const tick = useNow(60000);

  const pickup = pickupSettings(restaurant);
  const restaurantId = restaurant?._id;
  const chosenFulfillment = restaurantId
    ? (fulfillmentChoices[restaurantId] ?? readFulfillment(restaurantId))
    : "delivery";
  const fulfillment = pickup.enabled && chosenFulfillment === "pickup" ? "pickup" : "delivery";
  const isPickup = fulfillment === "pickup";

  const handleFulfillmentChange = (next) => {
    if (!restaurantId || next === fulfillment) return;
    setFulfillmentChoices((current) => ({ ...current, [restaurantId]: next }));
    writeFulfillment(restaurantId, next);
    setAppliedPromo(null);
    setChosenSlot(null);
    setScheduleError(null);
  };

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const slotsNow = useMemo(() => new Date(Math.max(tick, refreshedAt)), [tick, refreshedAt]);
  const slots = useMemo(() => slotsFor(restaurant, slotsNow, fulfillment), [restaurant, slotsNow, fulfillment]);
  const isClosedNow = Boolean(restaurant) && !restaurant.isOpenNow;
  const effectiveTiming = isClosedNow ? "later" : timing;
  const isScheduled = effectiveTiming === "later";
  const scheduledFor =
    isScheduled && chosenSlot && slots.some((slot) => slot.toISOString() === chosenSlot)
      ? chosenSlot
      : null;
  const effectiveDeliveryType = isScheduled || isPickup ? "standard" : deliveryType;
  const effectiveTip = isPickup ? 0 : tipAmount;

  const lines = useMemo(() => toBasketLines(items), [items]);
  const discount = appliedPromo
    ? computePromoDiscount({ promo: appliedPromo.promo, subtotal: totalPrice, deliveryFee: isPickup ? 0 : fees.deliveryFee })
    : 0;
  const pricing = useMemo(
    () => ({
      ...buildPriceBreakdown({
        subtotal: totalPrice,
        deliveryType: effectiveDeliveryType,
        tip: effectiveTip,
        discount,
        currency: fees.currency,
        fulfillment,
        pickupDiscountPercent: pickup.discountPercent,
      }),
      promoCode: appliedPromo?.code ?? null,
    }),
    [totalPrice, effectiveDeliveryType, effectiveTip, discount, fees.currency, fulfillment, pickup.discountPercent, appliedPromo?.code],
  );

  const blockers = [];
  if (!isPickup && !selectedDeliveryAddress) blockers.push(t("checkout.blockers.address"));
  else if (!isPickup && outOfRange?.addressId === selectedDeliveryAddress._id) {
    blockers.push(t("addressForm.outOfRangeBlocker"));
  }
  if (!paymentMethod) blockers.push(t("checkout.blockers.payment"));
  if (!restaurant?._id) blockers.push(t("checkout.blockers.restaurant"));
  if (isScheduled && !scheduledFor) {
    if (isPickup) {
      blockers.push(
        slots.length > 0
          ? t("pickup.pickTime")
          : t("pickup.noSlots", { days: SCHEDULING.maxDaysAhead }),
      );
    } else {
      blockers.push(
        slots.length > 0
          ? t("schedule.pickTime")
          : t("schedule.noSlots", { days: SCHEDULING.maxDaysAhead }),
      );
    }
  }

  const handleTimingChange = (next) => {
    setTiming(next);
    setScheduleError(null);
  };

  const handleSlotChange = (next) => {
    setChosenSlot(next);
    setScheduleError(null);
  };

  const handlePlaceOrder = () => {
    if (blockers.length > 0) return;

    createOrder({
      restaurantId: restaurant._id,
      ...(isPickup
        ? { fulfillment: "pickup" }
        : { deliveryAddressId: selectedDeliveryAddress._id, tip: tipAmount, deliveryType: effectiveDeliveryType }),
      paymentMethod,
      customerNotes: customerNotes.trim(),
      ...(scheduledFor ? { scheduledFor } : {}),
      ...(appliedPromo ? { promoCode: appliedPromo.code } : {}),
    }, {
      onError: (error) => {
        const code = error?.response?.data?.code;
        if (typeof code === "string" && code.startsWith("PROMO_")) setAppliedPromo(null);
        if (typeof code === "string" && code.startsWith("SCHEDULE_")) {
          setScheduleError(error?.response?.data?.message || null);
          setChosenSlot(null);
          setRefreshedAt(Date.now());
          fetchCart();
        }
        if (code === "RESTAURANT_CLOSED") fetchCart();
        if (code === "PICKUP_UNAVAILABLE") fetchCart();
        if (code === "OUT_OF_DELIVERY_RANGE" && !isPickup) {
          setOutOfRange({
            addressId: selectedDeliveryAddress._id,
            message: error?.response?.data?.message || t("addressForm.outOfRangeHint"),
          });
        }
      },
    });
  };

  if (isLoading && lines.length === 0) {
    return (
      <PageContainer width="reading" withBottomNav={false} className="py-6">
        <span className="sr-only" role="status">
          {t("checkout.loading")}
        </span>
        <ContentShell
          main={
            <Stack gap="xl">
              <Skeleton className="h-40 w-full rounded-md" />
              <Skeleton className="h-32 w-full rounded-md" />
              <Skeleton className="h-32 w-full rounded-md" />
            </Stack>
          }
          aside={<Skeleton className="h-96 w-full rounded-md" />}
        />
      </PageContainer>
    );
  }

  // An empty basket means there is nothing to check out. Redirecting silently
  // would be disorienting, so this explains itself.
  if (!isLoading && lines.length === 0) {
    return (
      <PageContainer width="narrow" withBottomNav={false} className="py-10">
        <EmptyState
          icon={ShoppingBag}
          title={t("checkout.empty.title")}
          description={t("checkout.empty.description")}
          action={
            <Button onClick={() => navigate("/discovery")}>
              {t("checkout.empty.action")}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (!restaurant && !isLoading) return <Navigate to="/discovery" replace />;

  return (
    <>
      <PageContainer
        width="reading"
        withBottomNav={false}
        // Room for the mobile sticky action bar.
        className="py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-10"
      >
        <ContentShell
          main={
            <Stack gap="2xl">
              {pickup.enabled && (
                <FulfillmentToggle
                  value={fulfillment}
                  onChange={handleFulfillmentChange}
                  discountPercent={pickup.discountPercent}
                />
              )}

              {isPickup ? (
                <PickupLocationStep step={1} restaurant={restaurant} />
              ) : (
                <AddressStep step={1} outOfRange={outOfRange} />
              )}

              <DeliveryTimeStep
                step={2}
                fulfillment={fulfillment}
                slots={slots}
                now={slotsNow}
                isClosedNow={isClosedNow}
                mode={effectiveTiming}
                slot={scheduledFor}
                onModeChange={handleTimingChange}
                onSlotChange={handleSlotChange}
                error={scheduleError}
              />

              {!isPickup && (
              <CheckoutSection
                step={3}
                title={t("checkout.speed.title")}
                isComplete
                description={t("checkout.speed.description", {
                  estimate: formatDeliveryEstimate(restaurant?.estimatedDeliveryTime),
                })}
              >
                <fieldset className="space-y-2">
                  <legend className="sr-only">{t("checkout.speed.legend")}</legend>
                  {deliveryTypes.map((option) => (
                    <OptionRow
                      key={option.value}
                      id={`delivery-${option.value}`}
                      name="delivery-type"
                      checked={effectiveDeliveryType === option.value}
                      disabled={isScheduled && option.value === "priority"}
                      onSelect={() => setDeliveryType(option.value)}
                      label={option.label}
                      description={
                        isScheduled && option.value === "priority"
                          ? t("schedule.priorityOff")
                          : option.description
                      }
                      meta={
                        option.value === "priority"
                          ? `+${formatPrice(fees.priorityFee, { currency: fees.currency })}`
                          : t("checkout.speed.included")
                      }
                    />
                  ))}
                </fieldset>
              </CheckoutSection>
              )}

              <CheckoutSection
                step={isPickup ? 3 : 4}
                title={t("checkout.payment.title")}
                isComplete={Boolean(paymentMethod)}
                description={isPickup ? t("pickup.payAtCounter") : t("checkout.payment.description")}
              >
                <fieldset className="space-y-2">
                  <legend className="sr-only">{t("checkout.payment.legend")}</legend>
                  {paymentMethods.map((option) => (
                    <OptionRow
                      key={option.value}
                      id={`payment-${option.value}`}
                      name="payment-method"
                      checked={paymentMethod === option.value}
                      onSelect={() => setPaymentMethod(option.value)}
                      label={option.label}
                      description={option.description}
                    />
                  ))}
                </fieldset>
              </CheckoutSection>

              {!isPickup && (
              <CheckoutSection
                step={5}
                title={t("checkout.tip.title")}
                description={t("checkout.tip.description")}
                isComplete
              >
                <div className="flex flex-wrap items-center gap-2">
                  {fees.tipPresets.map((amount) => {
                    const isActive = tipAmount === amount && customTip === "";
                    return (
                      <Button
                        key={amount}
                        type="button"
                        variant={isActive ? "primary" : "outline"}
                        size="sm"
                        aria-pressed={isActive}
                        onClick={() => {
                          setTipAmount(amount);
                          setCustomTip("");
                        }}
                      >
                        {amount === 0 ? t("checkout.tip.none") : formatPrice(amount, { currency: fees.currency })}
                      </Button>
                    );
                  })}

                  <div className="flex items-center gap-2">
                    <Label htmlFor="custom-tip" className="sr-only">
                      {t("checkout.tip.customLabel")}
                    </Label>
                    <Input
                      id="custom-tip"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={fees.maxTip}
                      step={fractionDigitsFor(fees.currency) === 0 ? "10" : "0.50"}
                      placeholder={t("checkout.tip.customPlaceholder")}
                      value={customTip}
                      onChange={(event) => {
                        const raw = event.target.value;
                        setCustomTip(raw);
                        const parsed = Number.parseFloat(raw);
                        setTipAmount(Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, fees.maxTip) : 0);
                      }}
                      className="h-9 w-24"
                    />
                  </div>
                </div>
              </CheckoutSection>
              )}

              <CheckoutSection
                step={isPickup ? 4 : 6}
                title={isPickup ? t("pickup.notesTitle") : t("checkout.notes.title")}
                description={isPickup ? t("pickup.notesDescription") : t("checkout.notes.description")}
                isComplete
              >
                <div className="space-y-2">
                  <Label htmlFor="order-notes" className="sr-only">
                    {t("checkout.notes.label")}
                  </Label>
                  <Textarea
                    id="order-notes"
                    rows={3}
                    value={customerNotes}
                    maxLength={MAX_ORDER_NOTES}
                    placeholder={t("checkout.notes.placeholder")}
                    onChange={(event) => setCustomerNotes(event.target.value)}
                    aria-describedby="order-notes-count"
                  />
                  <p id="order-notes-count" className="text-caption text-muted-foreground">
                    {t("checkout.notes.count", {
                      used: customerNotes.length,
                      max: MAX_ORDER_NOTES,
                    })}
                  </p>
                </div>
              </CheckoutSection>
            </Stack>
          }
          aside={
            <div className="space-y-4">
              <OrderSummaryCard
                lines={lines}
                restaurant={restaurant}
                pricing={pricing}
                blockers={blockers}
                isPlacing={isCreatingOrder}
                onPlaceOrder={handlePlaceOrder}
                promoSlot={
                  <PromoCodeField
                    restaurantId={restaurant?._id}
                    fulfillment={fulfillment}
                    currency={fees.currency}
                    applied={appliedPromo ? { ...appliedPromo, discount } : null}
                    onApply={setAppliedPromo}
                    onRemove={() => setAppliedPromo(null)}
                  />
                }
              />
              <UpsellRail lines={lines} />
            </div>
          }
        />

        <LegalConsent i18nKey="basket:checkout.terms" className="text-caption text-muted-foreground mt-6 text-center" />
      </PageContainer>

      {/* On mobile the total travels with the button, so the amount being
          committed to is never scrolled off-screen. */}
      <StickyActionBar className="lg:hidden">
        <Button
          size="lg"
          block
          disabled={blockers.length > 0}
          isLoading={isCreatingOrder}
          loadingLabel={t("checkout.placing")}
          onClick={handlePlaceOrder}
        >
          <span>{t("checkout.placeOrder")}</span>
          <span className="tabular ml-auto">{formatPrice(pricing.total, { currency: fees.currency })}</span>
        </Button>
        {blockers.length > 0 && (
          <p aria-live="polite" className="text-caption text-muted-foreground mt-2 text-center">
            {blockers[0]}
          </p>
        )}
      </StickyActionBar>
    </>
  );
}
