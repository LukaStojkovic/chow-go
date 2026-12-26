import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CheckCircle,
  Clock,
  MoreVertical,
  Package,
  XCircle,
  Ban,
} from "lucide-react";

export function OrderActionsDropdown({
  order,
  onConfirm,
  onReject,
  onCancel,
  onMarkPreparing,
  onMarkReady,
  onMarkCollected,
  isConfirming,
  isRejecting,
  isCancelling,
  isUpdating,
  isCollecting = false,
}) {
  const { t } = useTranslation(["seller", "common"]);
  const getMenuItems = () => {
    switch (order.status) {
      case "scheduled":
        return (
          <DropdownMenuItem
            onClick={() => onReject(order._id)}
            disabled={isRejecting}
          >
            <XCircle className="w-4 h-4 mr-2" />
            {t("orders.actions.reject")}
          </DropdownMenuItem>
        );
      case "pending":
        return (
          <>
            <DropdownMenuItem
              onClick={() => onConfirm(order._id)}
              disabled={isConfirming}
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              {t("orders.actions.accept")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onReject(order._id)}
              disabled={isRejecting}
            >
              <XCircle className="w-4 h-4 mr-2" />
              {t("orders.actions.reject")}
            </DropdownMenuItem>
          </>
        );
      case "confirmed":
        return (
          <>
            <DropdownMenuItem
              onClick={() => onMarkPreparing(order._id)}
              disabled={isUpdating}
            >
              <Clock className="w-4 h-4 mr-2" />
              {t("orders.actions.startPreparing")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onCancel(order._id)}
              disabled={isCancelling}
              className="text-destructive focus:text-destructive"
            >
              <Ban className="w-4 h-4 mr-2" />
              {t("orders.actions.cancel")}
            </DropdownMenuItem>
          </>
        );
      case "preparing":
        return (
          <>
            <DropdownMenuItem
              onClick={() => onMarkReady(order._id)}
              disabled={isUpdating}
            >
              <Package className="w-4 h-4 mr-2" />
              {t("orders.actions.markReady")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onCancel(order._id)}
              disabled={isCancelling}
              className="text-destructive focus:text-destructive"
            >
              <Ban className="w-4 h-4 mr-2" />
              {t("orders.actions.cancel")}
            </DropdownMenuItem>
          </>
        );
      case "ready":
        return (
          <>
          {order.fulfillment === "pickup" && onMarkCollected && (
            <>
              <DropdownMenuItem onClick={() => onMarkCollected(order._id)} disabled={isCollecting}>
                <CheckCircle className="w-4 h-4 mr-2" />
                {t("pickup.markCollected")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            onClick={() => onCancel(order._id)}
            disabled={isCancelling}
            className="text-destructive focus:text-destructive"
          >
            <Ban className="w-4 h-4 mr-2" />
            {t("orders.actions.cancel")}
          </DropdownMenuItem>
          </>
        );
      default:
        return null;
    }
  };

  const menuItems = getMenuItems();

  if (!menuItems) {
    return (
      <Button variant="ghost" size="icon" disabled aria-label={t("common:a11y.moreActions")}>
        <MoreVertical className="w-4 h-4" aria-hidden="true" />
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("common:a11y.moreActions")}>
          <MoreVertical className="w-4 h-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{menuItems}</DropdownMenuContent>
    </DropdownMenu>
  );
}
