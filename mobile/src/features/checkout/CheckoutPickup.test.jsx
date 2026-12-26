import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Linking } from "react-native";
import { formatPrice } from "@chowgo/shared/format";
import { t } from "@chowgo/shared/i18n";

import { useCreateOrder } from "@/hooks/Orders/useOrders";
import { useCartStore } from "@/store/useCartStore";
import { createTestQueryClient, createWrapper } from "@/test/utils";
import Checkout from "../../../app/(customer)/checkout";

jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));
jest.mock("@/components/feedback/routeErrorBoundary", () => ({
  __esModule: true,
  makeRouteErrorBoundary: () => () => null,
}));
jest.mock("@/components/map/Map", () => ({ __esModule: true, Map: () => null, MapMarker: () => null, toRegion: () => null }));
jest.mock("@/features/basket/UpsellRail", () => ({ __esModule: true, UpsellRail: () => null }));
jest.mock("@/features/checkout/PromoCodeField", () => ({ __esModule: true, PromoCodeField: () => null }));
jest.mock("@/features/legal/LegalConsent", () => ({ __esModule: true, LegalConsent: () => null }));
jest.mock("@/notifications/register", () => ({ __esModule: true, registerForPush: jest.fn() }));
jest.mock("@/hooks/Address/useAddresses", () => ({
  __esModule: true,
  useAddresses: () => ({
    isLoading: false,
    data: [{ _id: "a1", label: "Home", fullAddress: "Knez Mihailova 1", isDefault: true }],
  }),
}));
jest.mock("@/hooks/Orders/useOrders", () => ({ __esModule: true, useCreateOrder: jest.fn() }));
jest.mock("@/store/useToastStore", () => ({
  __esModule: true,
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() },
}));

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const restaurant = {
  _id: "r1",
  name: "Pekara",
  isActive: true,
  isOpenNow: true,
  currency: "RSD",
  timezone: "Europe/Belgrade",
  estimatedPreparationTime: 30,
  schedule: Object.fromEntries(DAYS.map((day) => [day, { isOpen: true, openingTime: "00:00", closingTime: "00:00" }])),
  address: { street: "Njegoševa 12", city: "Beograd" },
  location: { type: "Point", coordinates: [20.47, 44.81] },
  pickup: { enabled: true, discountPercent: 10 },
};

let mutateAsync;

async function renderCheckout(overrides = {}) {
  useCartStore.setState({
    items: [{ lineId: "m1", menuItem: { _id: "m1" }, name: "Burek", price: 300, quantity: 2 }],
    totalPrice: 600,
    restaurant: { ...restaurant, ...overrides },
    fetchCart: jest.fn(),
    clearLocalCart: jest.fn(),
  });
  const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Checkout />
    </SafeAreaProvider>,
    { wrapper: createWrapper(createTestQueryClient()) },
  );
}

const pickupPill = () =>
  screen.getByRole("radio", {
    name: `${t("basket:pickup.pickup")} ${t("basket:pickup.discountBadge", { percent: 10 })}`,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mutateAsync = jest.fn(async () => ({ _id: "o1" }));
  useCreateOrder.mockReturnValue({ mutateAsync, isPending: false });
});

it("switches to pickup: no address, tip or priority, shows the discount and sends fulfillment", async () => {
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  await renderCheckout();

  expect(screen.getByText(t("profile:delivery.deliverTo"))).toBeOnTheScreen();
  await fireEvent.press(pickupPill());

  expect(screen.queryByText(t("profile:delivery.deliverTo"))).toBeNull();
  expect(screen.queryByText(t("basket:checkout.tip.title"))).toBeNull();
  expect(screen.queryByText(t("basket:checkout.speed.title"))).toBeNull();
  expect(screen.getAllByText(formatPrice(690, { currency: "RSD" })).length).toBeGreaterThan(0);
  expect(screen.getByText(t("basket:pickup.timeTitle"))).toBeOnTheScreen();
  expect(screen.getByText(t("basket:pickup.payAtCounter"))).toBeOnTheScreen();
  expect(screen.getByText("Njegoševa 12, Beograd")).toBeOnTheScreen();
  expect(screen.getByText(`${t("basket:pickup.discount")} (10%)`)).toBeOnTheScreen();
  expect(screen.getByText(formatPrice(-60, { currency: "RSD" }))).toBeOnTheScreen();

  await fireEvent.press(screen.getByText(t("basket:pickup.directions")));
  expect(Linking.openURL).toHaveBeenCalledWith(expect.stringContaining("44.81,20.47"));

  await fireEvent.press(screen.getByText(t("basket:checkout.placeOrder")));
  await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
  const payload = mutateAsync.mock.calls[0][0];
  expect(payload).toMatchObject({ restaurantId: "r1", fulfillment: "pickup", paymentMethod: "cash" });
  expect(payload).not.toHaveProperty("deliveryAddressId");
  expect(payload).not.toHaveProperty("tip");
  expect(payload).not.toHaveProperty("deliveryType");
});

it("hides the pickup option when the restaurant does not offer it", async () => {
  await renderCheckout({ pickup: { enabled: false, discountPercent: 0 } });

  expect(screen.queryByText(t("basket:pickup.pickup"))).toBeNull();
  expect(screen.getByText(t("profile:delivery.deliverTo"))).toBeOnTheScreen();

  await fireEvent.press(screen.getByText(t("basket:checkout.placeOrder")));
  await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
  expect(mutateAsync.mock.calls[0][0]).toMatchObject({ deliveryAddressId: "a1" });
  expect(mutateAsync.mock.calls[0][0]).not.toHaveProperty("fulfillment");
});
