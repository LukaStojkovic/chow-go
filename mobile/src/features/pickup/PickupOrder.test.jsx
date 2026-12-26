import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { t } from "@chowgo/shared/i18n";

import { useCancelOrder, useOrder } from "@/hooks/Orders/useOrders";
import { getRestaurantOrderById, markOrderCollected } from "@/services/apiRestaurantOrder";
import { toast } from "@/store/useToastStore";
import { createWrapper } from "@/test/utils";
import OrderTracking from "../../../app/(customer)/order/[orderId]/index";
import SellerOrderDetail from "../../../app/(seller)/order/[orderId]";
import { SellerOrderCard } from "@/features/seller/SellerOrderCard";
import { orderView } from "./pickupOrder";

jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));
jest.mock("expo-image", () => ({ Image: () => null }));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ orderId: "665f1c2e9b1e8a0012abcdef" }),
}));
jest.mock("@/components/feedback/routeErrorBoundary", () => ({
  __esModule: true,
  makeRouteErrorBoundary: () => () => null,
}));
jest.mock("@/components/map/Map", () => ({ __esModule: true, Map: () => null, MapMarker: () => null, toRegion: () => null }));
jest.mock("@/features/orders/OrderTrackingMap", () => {
  const { Text } = require("react-native");
  return { __esModule: true, OrderTrackingMap: () => <Text>courier-map</Text> };
});
jest.mock("@/components/ui/Dialog", () => {
  const { View } = require("react-native");
  return {
    Sheet: ({ visible, children }) => (visible ? <View>{children}</View> : null),
    SheetActions: ({ children }) => <View>{children}</View>,
  };
});
jest.mock("@/hooks/Orders/useOrders", () => ({
  __esModule: true,
  useOrder: jest.fn(),
  useCancelOrder: jest.fn(),
}));
jest.mock("@/services/apiRestaurantOrder", () => ({
  __esModule: true,
  getRestaurantOrderById: jest.fn(),
  markOrderCollected: jest.fn(async () => ({})),
  rejectOrder: jest.fn(),
  cancelRestaurantOrder: jest.fn(),
  confirmOrder: jest.fn(),
  updateOrderStatus: jest.fn(),
}));
jest.mock("@/store/useToastStore", () => ({
  __esModule: true,
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() },
}));

const raw = {
  _id: "665f1c2e9b1e8a0012abcdef",
  status: "ready",
  fulfillment: "pickup",
  pickupCode: "4821",
  estimatedDeliveryTime: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  readyAt: new Date().toISOString(),
  restaurant: {
    _id: "r1",
    name: "Pekara",
    address: { street: "Njegoševa 12", city: "Beograd" },
    location: { type: "Point", coordinates: [20.47, 44.81] },
  },
  items: [{ _id: "l1", name: "Burek", price: 300, quantity: 1 }],
  subtotal: 300,
  pickupDiscount: 30,
  total: 420,
  currency: "RSD",
};

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (Component) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Component />
    </SafeAreaProvider>,
    { wrapper: createWrapper() },
  );

beforeEach(() => {
  jest.clearAllMocks();
  useOrder.mockReturnValue({ data: raw, isLoading: false, isError: false, refetch: jest.fn() });
  useCancelOrder.mockReturnValue({ mutateAsync: jest.fn(), isPending: false });
  getRestaurantOrderById.mockResolvedValue(raw);
});

it("shows the pickup code and where to collect it, with no courier map", async () => {
  await renderScreen(OrderTracking);

  expect(screen.getByText("4821")).toBeOnTheScreen();
  expect(screen.getByText(t("order:pickup.codeHint"))).toBeOnTheScreen();
  expect(screen.getByText(t("order:pickup.collectFrom"))).toBeOnTheScreen();
  expect(screen.getByText("Njegoševa 12, Beograd")).toBeOnTheScreen();
  expect(screen.getAllByText(t("order:pickup.status.ready.label")).length).toBeGreaterThan(0);
  expect(screen.getByText(t("order:pickup.status.ready.description"))).toBeOnTheScreen();
  expect(screen.queryByText("courier-map")).toBeNull();
  expect(screen.queryByText(t("order:tracking.courierHeading"))).toBeNull();
  expect(screen.getByText(t("order:pickup.step.collected.label"))).toBeOnTheScreen();
  expect(screen.queryByText(t("order:timeline.assigned"))).toBeNull();
});

it("labels a collected pickup as collected", () => {
  const view = orderView({ ...raw, status: "delivered", collectedAt: new Date().toISOString() });
  expect(view.statusLabel).toBe(t("order:pickup.status.delivered.label"));
  expect(view.steps.every((step) => step.state === "complete")).toBe(true);
  expect(view.steps.map((step) => step.id)).toEqual(["received", "confirmed", "preparing", "ready", "collected"]);
});

it("lets the seller mark a ready pickup as collected from the detail screen", async () => {
  await renderScreen(SellerOrderDetail);

  const button = await screen.findByText(t("seller:pickup.markCollected"));
  expect(screen.getByText(t("seller:pickup.badge"))).toBeOnTheScreen();
  expect(screen.getByText("4821")).toBeOnTheScreen();
  expect(screen.queryByText(t("profile:delivery.deliverTo"))).toBeNull();

  await fireEvent.press(button);
  await waitFor(() => expect(markOrderCollected).toHaveBeenCalledWith("665f1c2e9b1e8a0012abcdef"));
  expect(toast.success).toHaveBeenCalledWith(t("seller:pickup.collected"));
});

it("offers mark as collected on the board card only for a ready pickup", async () => {
  const onCollect = jest.fn();
  const { rerender } = await render(
    <SellerOrderCard order={orderView(raw)} onPress={jest.fn()} onOpen={jest.fn()} onAdvance={jest.fn()} onCollect={onCollect} />,
    { wrapper: createWrapper() },
  );

  expect(screen.getByText(t("seller:pickup.code", { code: "4821" }))).toBeOnTheScreen();
  await fireEvent.press(screen.getByText(t("seller:pickup.markCollected")));
  expect(onCollect).toHaveBeenCalled();

  await rerender(
    <SellerOrderCard
      order={orderView({ ...raw, fulfillment: "delivery", pickupCode: undefined })}
      onPress={jest.fn()}
      onOpen={jest.fn()}
      onAdvance={jest.fn()}
      onCollect={onCollect}
    />,
  );
  expect(screen.queryByText(t("seller:pickup.markCollected"))).toBeNull();
});
