import Order from "../models/Order.js";
import Courier from "../models/Courier.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { AppError } from "../utils/AppError.js";
import { cancelOrderOperation, rejectOrderOperation } from "./restaurantOrder.service.js";
import { PICKUP_LIMITS } from "@chowgo/shared/pickup";
import * as notificationService from "./orderNotification.service.js";
import * as socketService from "./orderSocket.service.js";
import { releaseOrphanedRedemptions, releasePromoForOrder } from "./promoCode.service.js";

// Nothing used to move an order a person had abandoned: a pending order a
// restaurant never answered sat there forever, a courier could sit on an
// assigned order indefinitely, and a delivery whose courier vanished could not
// be cancelled by anyone. These run from the cron job every minute. Each write
// is conditional on the status it expects, so overlapping runs - or several
// backend instances each running the cron - cannot double-apply.

const BATCH = 100;
const minutesAgo = (now, minutes) => new Date(now.getTime() - minutes * 60 * 1000);

export const AUTO_REJECT_REASON = "The restaurant did not respond in time";
export const AUTO_RELEASE_REASON = "Released automatically: not picked up in time";
export const PICKUP_NOT_COLLECTED_REASON = "Not collected at the counter in time";

// A scheduled order becomes a new pending order once the kitchen has to
// start on it. From here it is an ordinary order: the seller is alerted, and
// the pending timeout counts from this moment rather than from when it was
// booked days ago.
export async function releaseDueScheduledOrders(now = new Date()) {
  const due = await Order.find({ status: "scheduled", releaseAt: { $lte: now } })
    .select("_id")
    .limit(BATCH)
    .lean();

  let released = 0;
  for (const { _id } of due) {
    const order = await Order.findOneAndUpdate(
      { _id, status: "scheduled" },
      { $set: { status: "pending", releasedAt: now } },
      { new: true },
    );
    if (!order) continue;
    await socketService.emitOrderPlaced(order);
    released++;
  }
  return released;
}

export async function rejectStalePendingOrders(now = new Date()) {
  const cutoff = minutesAgo(now, env.pendingTimeoutMinutes);
  const stale = await Order.find({
    status: "pending",
    $or: [
      { releasedAt: { $lt: cutoff } },
      { releasedAt: { $exists: false }, createdAt: { $lt: cutoff } },
      { releasedAt: null, createdAt: { $lt: cutoff } },
    ],
  })
    .select("_id restaurant")
    .limit(BATCH)
    .lean();

  let rejected = 0;
  for (const order of stale) {
    try {
      await rejectOrderOperation(order._id, order.restaurant, AUTO_REJECT_REASON);
      rejected++;
    } catch (error) {
      if (error?.code !== "ORDER_STATUS_CONFLICT") {
        logger.error({ err: error, orderId: String(order._id) }, "Auto-reject failed");
      }
    }
  }
  return rejected;
}

export async function releaseStaleAssignments(now = new Date()) {
  const stale = await Order.find({
    status: "assigned",
    assignedAt: { $lt: minutesAgo(now, env.assignedTimeoutMinutes) },
  })
    .select("_id courier")
    .limit(BATCH)
    .lean();

  let released = 0;
  for (const { _id, courier } of stale) {
    const order = await Order.findOneAndUpdate(
      { _id, status: "assigned", courier },
      { $set: { status: "ready", courier: null, assignedAt: null, courierNotes: AUTO_RELEASE_REASON } },
      { new: true },
    );
    if (!order) continue;
    await Courier.updateOne(
      { _id: courier, currentOrder: _id },
      { $set: { currentOrder: null, isAvailable: true } },
    );
    await socketService.emitOrderCourierUnassigned(order, AUTO_RELEASE_REASON);
    socketService.emitOrderBackToPool(order);
    released++;
  }
  return released;
}

// A pickup order left at the counter would otherwise stay "ready" forever and
// clutter the seller's board. It ends as cancelled by the restaurant, which
// also gives a promo use back.
export async function closeUncollectedPickups(now = new Date()) {
  const stale = await Order.find({
    status: "ready",
    fulfillment: "pickup",
    readyAt: { $lt: minutesAgo(now, PICKUP_LIMITS.noShowMinutes) },
  })
    .select("_id restaurant")
    .limit(BATCH)
    .lean();

  let closed = 0;
  for (const order of stale) {
    try {
      await cancelOrderOperation(order._id, order.restaurant, PICKUP_NOT_COLLECTED_REASON);
      closed++;
    } catch (error) {
      if (error?.code !== "ORDER_STATUS_CONFLICT") {
        logger.error({ err: error, orderId: String(order._id) }, "Closing an uncollected pickup failed");
      }
    }
  }
  return closed;
}

// No admin surface exists to act on these, so the most useful thing is a log
// line an alert can key on.
export async function reportStuckDeliveries(now = new Date()) {
  const stuck = await Order.find({
    status: { $in: ["picked_up", "in_transit"] },
    pickedUpAt: { $lt: minutesAgo(now, env.stuckDeliveryMinutes) },
  })
    .select("_id orderNumber courier status pickedUpAt")
    .limit(BATCH)
    .lean();

  if (stuck.length > 0) {
    logger.warn(
      { orders: stuck.map((o) => ({ id: String(o._id), orderNumber: o.orderNumber, courier: String(o.courier), status: o.status })) },
      `${stuck.length} deliveries in progress for over ${env.stuckDeliveryMinutes} minutes`,
    );
  }
  return stuck.length;
}

export async function recoverStuckOrders(now = new Date()) {
  const [scheduled, rejected, released, uncollected, stuck, promos] = [
    await releaseDueScheduledOrders(now),
    await rejectStalePendingOrders(now),
    await releaseStaleAssignments(now),
    await closeUncollectedPickups(now),
    await reportStuckDeliveries(now),
    await releaseOrphanedRedemptions(now),
  ];
  if (scheduled || rejected || released || uncollected || promos) {
    logger.info({ scheduled, rejected, released, uncollected, stuck, promos }, "Recovered stuck orders");
  }
  return { scheduled, rejected, released, uncollected, stuck, promos };
}

/**
 * Support's way to end any order that is not finished, until there is an admin
 * console. Frees the courier and tells the customer, restaurant and courier.
 * Used by scripts/forceCancelOrder.js.
 */
export async function forceCancelOrder(orderId, reason) {
  const cancellationReason = `Cancelled by support: ${reason || "no reason given"}`;
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: { $nin: ["delivered", "cancelled", "rejected"] } },
    {
      $set: {
        status: "cancelled",
        cancelledAt: new Date(),
        cancellationReason,
        cancelledBy: "admin",
      },
    },
    { new: true },
  );

  if (!order) {
    const exists = await Order.exists({ _id: orderId });
    throw new AppError(exists ? "That order is already finished" : "Order not found", exists ? 409 : 404);
  }

  if (order.courier) {
    await Courier.updateOne(
      { _id: order.courier, currentOrder: order._id },
      { $set: { currentOrder: null, isAvailable: true } },
    );
  }
  if (order.promo?.promoCode) await releasePromoForOrder(order._id);

  await notificationService.createOrderCancelledNotification(order, cancellationReason);
  await socketService.emitOrderCancelled(order.customer, order, cancellationReason);
  await socketService.emitOrderCancelledByCustomer(
    { _id: order._id, courier: order.courier, restaurant: order.restaurant },
    cancellationReason,
  );

  return order;
}
