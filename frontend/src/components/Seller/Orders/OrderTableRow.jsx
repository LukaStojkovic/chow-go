import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { CalendarClock, CheckCircle, Clock, Package, ShoppingBag, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cancellationReasonText } from "@/features/orders/pickup";
import { useTranslation } from "react-i18next";
import { OrderActionsDropdown } from "./OrderActionsDropdown";

import { formatPrice } from "@chowgo/shared/format";
import { optionsSummary } from "@chowgo/shared/menuOptions";
import { formatScheduledFor } from "@chowgo/shared/deliveryTime";
export function OrderTableRow({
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
  const { t } = useTranslation(["order", "seller"]);
  const isPickup = order.fulfillment === "pickup";
  const reason = ["cancelled", "rejected"].includes(order.status)
    ? cancellationReasonText(order.cancellationReason || order.rejectionReason)
    : null;
  const getStatusVariant = (status) => {
    switch (status) {
      case "pending":
        return "default";
      case "confirmed":
      case "preparing":
        return "secondary";
      case "ready":
        return "outline";
      case "delivered":
        return "success";
      case "cancelled":
      case "rejected":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "scheduled":
        return <CalendarClock className="w-3 h-3" />;
      case "pending":
        return <Clock className="w-3 h-3" />;
      case "confirmed":
      case "preparing":
        return <Package className="w-3 h-3" />;
      case "ready":
        return <CheckCircle className="w-3 h-3" />;
      case "cancelled":
      case "rejected":
        return <XCircle className="w-3 h-3" />;
      default:
        return null;
    }
  };

  return (
    <TableRow>
      <TableCell className="font-mono text-primary">
        {order.orderNumber}
      </TableCell>
      <TableCell>
        <div className="font-medium">{order.customer?.name || "Unknown"}</div>
        <div className="text-sm text-muted-foreground">
          {new Date(order.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">
        <div className="flex flex-col">
          <span>{order.items.length}x items</span>
          {order.items.length > 0 && (
            <ul className="mt-0.5 space-y-0.5 text-xs text-muted-foreground/70">
              {order.items.map((item, index) => (
                <li key={item.lineId || index}>
                  <span className="tabular">{item.quantity}&times;</span> {item.name}
                  {optionsSummary(item.options) && (
                    <span className="block pl-4">{optionsSummary(item.options)}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Badge variant={getStatusVariant(order.status)}>
          <span className="flex items-center gap-1">
            {getStatusIcon(order.status)}
            {order.status.replace("_", " ").toUpperCase()}
          </span>
        </Badge>
        {isPickup && (
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">
              <ShoppingBag className="w-3 h-3" aria-hidden="true" />
              {t("seller:pickup.badge")}
            </Badge>
            {order.pickupCode && (
              <span className="font-mono text-xs font-semibold tabular">
                {t("seller:pickup.code", { code: order.pickupCode })}
              </span>
            )}
          </div>
        )}
        {isPickup && order.status === "ready" && (
          <div className="mt-1 text-xs text-muted-foreground">{t("seller:pickup.waiting")}</div>
        )}
        {reason && <div className="mt-1 text-xs text-muted-foreground">{reason}</div>}
        {order.status === "scheduled" && order.scheduledFor && (
          <div className="mt-1 text-xs text-muted-foreground">
            {t("order:scheduled.title")} {formatScheduledFor(order.scheduledFor)}
          </div>
        )}
      </TableCell>
      <TableCell className="font-bold">{formatPrice(order.total, { currency: order.currency })}</TableCell>
      <TableCell className="text-right">
        {isPickup && order.status === "ready" && onMarkCollected && (
          <Button
            size="sm"
            className="mr-1"
            isLoading={isCollecting}
            onClick={() => onMarkCollected(order._id)}
          >
            {t("seller:pickup.markCollected")}
          </Button>
        )}
        <OrderActionsDropdown
          order={order}
          onConfirm={onConfirm}
          onReject={onReject}
          onCancel={onCancel}
          onMarkPreparing={onMarkPreparing}
          onMarkReady={onMarkReady}
          onMarkCollected={onMarkCollected}
          isCollecting={isCollecting}
          isConfirming={isConfirming}
          isRejecting={isRejecting}
          isCancelling={isCancelling}
          isUpdating={isUpdating}
        />
      </TableCell>
    </TableRow>
  );
}
