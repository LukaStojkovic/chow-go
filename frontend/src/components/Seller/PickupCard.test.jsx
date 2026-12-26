import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@chowgo/shared/i18n";

import { getPickupSettings, savePickupSettings } from "@/services/apiSellerReports";
import { axiosError, renderWithProviders } from "@/test/utils";
import { PickupCard } from "./PickupCard";

vi.mock("@/services/apiSellerReports", () => ({ getPickupSettings: vi.fn(), savePickupSettings: vi.fn() }));

const discount = () => screen.getByLabelText(t("seller:pickup.settings.discount"));
const saveButton = () => screen.getByRole("button", { name: t("seller:pickup.settings.save") });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  getPickupSettings.mockResolvedValue({ enabled: false, discountPercent: 0 });
  savePickupSettings.mockImplementation(async (settings) => settings);
});

describe("PickupCard", () => {
  it("suggests 10% when pickup is first switched on and saves with a PUT", async () => {
    const user = userEvent.setup();
    renderWithProviders(<PickupCard />);
    const toggle = await screen.findByRole("switch", { name: t("seller:pickup.settings.enable") });
    await waitFor(() => expect(toggle).toBeEnabled());

    expect(saveButton()).toBeDisabled();
    await user.click(toggle);
    expect(discount()).toHaveValue(10);

    await user.click(saveButton());
    await waitFor(() => expect(savePickupSettings).toHaveBeenCalled());
    expect(savePickupSettings.mock.calls[0][0]).toEqual({ enabled: true, discountPercent: 10 });
    await waitFor(() => expect(saveButton()).toBeDisabled());
  });

  it("refuses a discount above the limit without calling the server", async () => {
    getPickupSettings.mockResolvedValue({ enabled: true, discountPercent: 5 });
    const user = userEvent.setup();
    renderWithProviders(<PickupCard />);
    await waitFor(() => expect(discount()).toHaveValue(5));

    fireEvent.change(discount(), { target: { value: "45" } });
    await user.click(saveButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(t("errors:pickup.settingsInvalid", { max: 30 }));
    expect(savePickupSettings).not.toHaveBeenCalled();
  });

  it("shows the server's refusal", async () => {
    getPickupSettings.mockResolvedValue({ enabled: true, discountPercent: 5 });
    savePickupSettings.mockRejectedValue(
      axiosError(400, { code: "PICKUP_SETTINGS_INVALID", message: "The pickup discount must be a whole number from 0 to 30%" }),
    );
    const user = userEvent.setup();
    renderWithProviders(<PickupCard />);
    await waitFor(() => expect(discount()).toHaveValue(5));

    fireEvent.change(discount(), { target: { value: "12" } });
    await user.click(saveButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("The pickup discount must be a whole number from 0 to 30%");
  });
});
