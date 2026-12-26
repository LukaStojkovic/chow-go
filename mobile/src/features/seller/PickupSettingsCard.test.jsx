import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { t } from "@chowgo/shared/i18n";

import { getPickupSettings, setPickupSettings } from "@/services/apiRestaurantStatus";
import { useAuthStore } from "@/store/useAuthStore";
import { toast } from "@/store/useToastStore";
import { axiosError, createWrapper } from "@/test/utils";
import { PickupSettingsCard } from "./PickupSettingsCard";

jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));
jest.mock("@/services/apiRestaurantStatus", () => ({
  __esModule: true,
  getPickupSettings: jest.fn(),
  setPickupSettings: jest.fn(),
}));
jest.mock("@/store/useToastStore", () => ({
  __esModule: true,
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() },
}));

const INVALID = "The pickup discount must be a whole number from 0 to 30%";

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ authUser: { _id: "u1", role: "seller", restaurant: [{ _id: "r1" }] } });
  getPickupSettings.mockResolvedValue({ enabled: false, discountPercent: 0 });
});

it("suggests a discount when pickup is switched on and saves it", async () => {
  setPickupSettings.mockResolvedValue({ enabled: true, discountPercent: 15 });
  await render(<PickupSettingsCard />, { wrapper: createWrapper() });
  await waitFor(() => expect(getPickupSettings).toHaveBeenCalled());

  await fireEvent(screen.getByLabelText(t("seller:pickup.settings.enable")), "valueChange", true);
  const input = screen.getByLabelText(t("seller:pickup.settings.discount"));
  expect(input.props.value).toBe("10");

  await fireEvent.changeText(input, "15");
  await fireEvent.press(screen.getByText(t("seller:pickup.settings.save")));

  await waitFor(() => expect(setPickupSettings).toHaveBeenCalled());
  expect(setPickupSettings.mock.calls[0][0]).toEqual({ enabled: true, discountPercent: 15 });
  expect(toast.success).toHaveBeenCalledWith(t("seller:pickup.settings.saved"));
});

it("shows the server refusal under the discount", async () => {
  getPickupSettings.mockResolvedValue({ enabled: true, discountPercent: 10 });
  setPickupSettings.mockRejectedValue(axiosError(400, { code: "PICKUP_SETTINGS_INVALID", message: INVALID }));
  await render(<PickupSettingsCard />, { wrapper: createWrapper() });
  const input = await screen.findByDisplayValue("10");

  await fireEvent.changeText(input, "12");
  await fireEvent.press(screen.getByText(t("seller:pickup.settings.save")));

  expect(await screen.findByText(INVALID)).toBeOnTheScreen();
});

it("refuses a discount above the maximum without calling the server", async () => {
  getPickupSettings.mockResolvedValue({ enabled: true, discountPercent: 10 });
  await render(<PickupSettingsCard />, { wrapper: createWrapper() });
  const input = await screen.findByDisplayValue("10");

  await fireEvent.changeText(input, "45");
  await fireEvent.press(screen.getByText(t("seller:pickup.settings.save")));

  expect(screen.getByText(t("errors:pickup.settingsInvalid", { max: 30 }))).toBeOnTheScreen();
  expect(setPickupSettings).not.toHaveBeenCalled();
});
