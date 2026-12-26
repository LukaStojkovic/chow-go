import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t } from "@chowgo/shared/i18n";

import { markOrderCollected } from "@/services/apiRestaurantOrder";

export function useMarkCollected() {
  const queryClient = useQueryClient();

  const { mutate: markCollected, isPending: isCollecting } = useMutation({
    mutationFn: (orderId) => markOrderCollected(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["restaurantOrders"] });
      toast.success(t("seller:pickup.collected"));
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || t("seller:pickup.collectFailed"));
    },
  });

  return { markCollected, isCollecting };
}
