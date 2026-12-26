import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPickupSettings, setPickupSettings } from "@/services/apiRestaurantStatus";
import { useOwnRestaurantId } from "./useMenuItems";

export const PICKUP_SETTINGS_KEY = ["pickupSettings"];

export function usePickupSettings() {
  const restaurantId = useOwnRestaurantId();
  return useQuery({ queryKey: PICKUP_SETTINGS_KEY, queryFn: getPickupSettings, enabled: Boolean(restaurantId) });
}

export function useSavePickupSettings() {
  const queryClient = useQueryClient();
  const restaurantId = useOwnRestaurantId();
  return useMutation({
    mutationFn: setPickupSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(PICKUP_SETTINGS_KEY, settings);
      queryClient.invalidateQueries({ queryKey: ["ownRestaurant", restaurantId] });
    },
  });
}
