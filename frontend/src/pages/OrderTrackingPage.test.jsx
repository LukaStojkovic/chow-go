import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatTime } from "@chowgo/shared/format";
import { useGetOrderById } from "@/hooks/Orders/useGetOrderById";
import { renderWithProviders } from "@/test/utils";
import OrderTrackingPage from "./OrderTrackingPage";

vi.mock("@/hooks/Orders/useGetOrderById", () => ({ useGetOrderById: vi.fn() }));
vi.mock("@/hooks/Orders/useCancelOrder", () => ({
  useCancelOrder: () => ({ cancelOrder: vi.fn(), isCancelling: false }),
}));
vi.mock("@/hooks/Orders/useReorder", () => ({
  useReorder: () => ({ reorder: vi.fn(), isReordering: false, conflict: null }),
}));
vi.mock("@/contexts/SocketContext", () => ({ useSocket: () => ({ socket: null, isConnected: false }) }));
vi.mock("@/components/OrderTracking/OrderTrackingLiveMap", () => ({ OrderTrackingLiveMap: () => null }));

const NOW = new Date(2026, 9, 9, 10, 0);
const SLOT = new Date(2026, 9, 10, 19, 30);

function renderOrder(overrides) {
  useGetOrderById.mockReturnValue({
    order: {
      _id: "o1",
      orderNumber: "1042",
      status: "scheduled",
      createdAt: NOW.toISOString(),
      scheduledFor: SLOT.toISOString(),
      estimatedDeliveryTime: SLOT.toISOString(),
      releaseAt: new Date(SLOT.getTime() - 50 * 60000).toISOString(),
      items: [],
      currency: "RSD",
      ...overrides,
    },
    isLoadingOrder: false,
    error: null,
    refetch: vi.fn(),
  });
  renderWithProviders(<OrderTrackingPage />);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("OrderTrackingPage for a scheduled order", () => {
  it("shows the booked time instead of an arrival estimate, and offers cancel", () => {
    renderOrder();

    expect(screen.getByText("Scheduled for")).toBeInTheDocument();
    expect(screen.getByText(`Tomorrow, ${formatTime(SLOT)}`)).toBeInTheDocument();
    expect(screen.getByText(/about 50 minutes before/)).toBeInTheDocument();
    expect(screen.queryByText("Estimated arrival")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel order" })).toBeInTheDocument();
  });

  it("goes back to the arrival estimate once released to the kitchen", () => {
    renderOrder({ status: "pending" });
    expect(screen.queryByText("Scheduled for")).not.toBeInTheDocument();
    expect(screen.getByText("Estimated arrival")).toBeInTheDocument();
  });
});

describe("OrderTrackingPage for a pickup order", () => {
  const pickupOrder = (overrides) =>
    renderOrder({
      status: "ready",
      fulfillment: "pickup",
      pickupCode: "4821",
      scheduledFor: null,
      releaseAt: null,
      estimatedDeliveryTime: new Date(NOW.getTime() + 15 * 60000).toISOString(),
      restaurant: { _id: "r1", name: "Night Kitchen", address: { street: "Knez Mihailova 1", city: "Beograd" } },
      courier: { _id: "c1", userId: { name: "Should Not Show" } },
      ...overrides,
    });

  it("shows the code, where to collect it and no courier", () => {
    pickupOrder();

    expect(screen.getByText("4821")).toBeInTheDocument();
    expect(screen.getByText("Show this code at the counter")).toBeInTheDocument();
    expect(screen.getAllByText("Ready for pickup").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /get directions/i })).toHaveAttribute(
      "href",
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("Knez Mihailova 1, Beograd")}`,
    );
    expect(screen.queryByText("Should Not Show")).not.toBeInTheDocument();
    expect(screen.queryByText("Estimated arrival")).not.toBeInTheDocument();
    expect(screen.queryByText("Courier assigned")).not.toBeInTheDocument();
    expect(screen.queryByText("On the way")).not.toBeInTheDocument();
  });

  it("says when it will be ready", () => {
    pickupOrder({ status: "preparing" });
    expect(screen.getByText(`Ready around ${formatTime(new Date(NOW.getTime() + 15 * 60000))}`)).toBeInTheDocument();
  });

  it("calls a collected order Collected", () => {
    pickupOrder({ status: "delivered", collectedAt: NOW.toISOString() });
    expect(screen.getAllByText("Collected").length).toBeGreaterThan(0);
    expect(screen.queryByText("4821")).not.toBeInTheDocument();
  });

  it("explains a no-show cancellation", () => {
    pickupOrder({ status: "cancelled", cancellationReason: "Not collected at the counter in time" });
    expect(screen.getByText("Not collected at the counter in time")).toBeInTheDocument();
  });
});
