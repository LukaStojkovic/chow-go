// Pickup end to end: a restaurant turns it on with its own discount, a
// customer orders with no address and no delivery fee, the order never
// reaches couriers, the seller marks it collected (or the cron closes it as
// not collected), and the money splits the way reporting expects.
//
//   node scripts/checkPickup.js
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { spawn } from "child_process";
import { randomBytes } from "crypto";
import mongoose from "mongoose";
import path from "path";

const PORT = 11500 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const cwd = path.resolve(import.meta.dirname, "..");

let passed = 0;
let failed = 0;
const ok = (label, cond, detail = "") => {
  cond ? passed++ : failed++;
  console.log(`  ${cond ? "PASS" : "FAIL"}  ${label}${detail && !cond ? ` - ${detail}` : ""}`);
};

const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.MONGODB_URL = replSet.getUri();
process.env.JWT_SECRET = randomBytes(48).toString("base64url");
process.env.LOG_LEVEL = "silent";

const child = spawn(process.execPath, ["index.js"], {
  cwd,
  env: { ...process.env, PORT: String(PORT), NODE_ENV: "development", MAIL_DISABLED: "true", REDIS_URL: "" },
  stdio: ["ignore", "ignore", "inherit"],
});

try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }

  await mongoose.connect(process.env.MONGODB_URL);
  const { default: User } = await import("../models/User.js");
  const { default: Restaurant } = await import("../models/Restaurant.js");
  const { default: MenuItem } = await import("../models/MenuItem.js");
  const { default: Addresses } = await import("../models/Addresses.js");
  const { default: Order } = await import("../models/Order.js");
  const { default: Courier } = await import("../models/Courier.js");
  const { default: Notification } = await import("../models/OrderNotification.js");
  const { generateToken } = await import("../utils/generateToken.js");
  const { restaurantEarningsOf, platformEarningsOf } = await import("../utils/earnings.js");
  const { closeUncollectedPickups, PICKUP_NOT_COLLECTED_REASON } = await import("../services/orderRecovery.service.js");
  const { firstDeliverySlot, schedulingInputs } = await import("@chowgo/shared/scheduling");
  await Restaurant.init();
  await Order.init();

  const token = (user) => generateToken(user, null, false, { skipCookie: true });
  const call = async (method, p, auth, body) => {
    const res = await fetch(BASE + p, {
      method,
      headers: { "Content-Type": "application/json", "X-Client": "mobile", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  const allDay = Object.fromEntries(
    ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].map((d) => [d, { isOpen: true, openingTime: "00:00", closingTime: "00:00" }]),
  );
  const makeRestaurant = async (tag) => {
    const owner = await User.create({ name: `O${tag}`, email: `o${tag}@pickup.test`, password: "x", role: "seller" });
    const restaurant = await Restaurant.create({
      ownerId: owner._id, name: `Pickup ${tag}`, email: `r${tag}@pickup.test`, phone: "0622222222", cuisineType: "pizza", description: "t",
      profilePicture: "https://res.cloudinary.com/demo/image/upload/x.jpg",
      address: { street: "S", city: "C", zipCode: "11000", country: "Serbia" },
      location: { type: "Point", coordinates: [20.45, 44.8] }, isActive: true, isOpenNow: true, schedule: allDay, currency: "RSD",
    });
    const dish = await MenuItem.create({
      restaurant: restaurant._id, owner: owner._id, name: "Pizza", description: "d", price: 1005, category: "Pizza", available: true,
      imageUrls: ["https://res.cloudinary.com/demo/image/upload/p.jpg"],
    });
    return { owner, restaurant, dish, token: token(owner) };
  };
  const a = await makeRestaurant("A");
  const b = await makeRestaurant("B");
  const admin = await User.create({ name: "Adm", email: "adm@pickup.test", password: "x", role: "customer", phoneNumber: "0600000009", isAdmin: true });
  const customer = await User.create({ name: "C", email: "c@pickup.test", password: "x", role: "customer", phoneNumber: "0600000000" });
  const customerToken = token(customer);
  const address = await Addresses.create({
    userId: customer._id, label: "Home", addressType: "house", fullAddress: "A 1", location: { type: "Point", coordinates: [20.46, 44.81] },
  });
  const courierUser = await User.create({ name: "K", email: "k@pickup.test", password: "x", role: "courier" });
  await Courier.create({
    userId: courierUser._id, fullName: "K", phoneNumber: "0600000003", email: "k@pickup.test", vehicleType: "bike",
    vehicleNumber: "BG-1", vehicleModel: "V", profilePicture: "https://example.test/k.jpg", verificationStatus: "verified",
    isAvailable: true, isOnDuty: true, currentLocation: { type: "Point", coordinates: [20.45, 44.8] },
  });
  const courierToken = token(courierUser);

  const order = async (r, body, headers = {}) => {
    await call("POST", "/api/cart/items", customerToken, { menuItemId: String(r.dish._id), quantity: 1 });
    return call("POST", "/api/orders/create", customerToken, { restaurantId: String(r.restaurant._id), paymentMethod: "cash", ...body, ...headers });
  };
  const clearCart = () => mongoose.connection.collection("carts").deleteMany({ user: customer._id });

  console.log("\nsettings");
  let r = await call("GET", "/api/restaurant/pickup", a.token);
  ok("pickup starts off", r.status === 200 && r.body?.data?.enabled === false && r.body.data.discountPercent === 0, JSON.stringify(r.body));
  r = await order(a, { fulfillment: "pickup" });
  ok("a restaurant without pickup refuses it", r.status === 400 && r.body?.code === "PICKUP_UNAVAILABLE", `${r.status} ${r.body?.code}`);
  await clearCart();
  r = await call("PUT", "/api/restaurant/pickup", a.token, { enabled: true, discountPercent: 31 });
  ok("the discount is capped at 30%", r.status === 400 && r.body?.code === "PICKUP_SETTINGS_INVALID" && r.body?.details?.field === "discountPercent");
  r = await call("PUT", "/api/restaurant/pickup", a.token, { enabled: true, discountPercent: 10 });
  ok("the seller turns pickup on with a 10% discount", r.body?.data?.enabled === true && r.body.data.discountPercent === 10);
  r = await call("PUT", "/api/restaurant/pickup", customerToken, { enabled: true });
  ok("customers cannot", r.status === 403);
  r = await call("GET", "/api/discover/search?lat=44.8&lon=20.45&q=pickup&pickup=true");
  ok("search can show only restaurants that offer pickup",
    r.body?.restaurants?.length === 1 && r.body.restaurants[0].name === "Pickup A" && r.body.restaurants[0].pickup?.enabled === true,
    JSON.stringify(r.body?.restaurants?.map((x) => x.name)));

  console.log("\nplacing a pickup order");
  r = await order(a, { fulfillment: "drone" });
  ok("an unknown fulfillment is refused", r.status === 400 && r.body?.code === "FULFILLMENT_INVALID", r.body?.code);
  await clearCart();
  r = await order(a, {});
  ok("delivery still needs an address", r.status === 400, String(r.status));
  await clearCart();

  const before = Date.now();
  r = await order(a, { fulfillment: "pickup", tip: 200, deliveryType: "priority" });
  const placed = r.body?.data?.order;
  ok("a pickup order needs no address", r.status === 201 && placed?.fulfillment === "pickup" && !placed.deliveryAddress && !placed.deliveryAddressSnapshot?.fullAddress,
    `${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  ok("no delivery fee, priority fee or tip", placed?.deliveryFee === 0 && placed.priorityFee === 0 && placed.tip === 0);
  ok("the restaurant's discount is taken off", placed?.pickupDiscount === 100.5 && placed.total === 1005 + 150 - 100.5, `${placed?.pickupDiscount} ${placed?.total}`);
  ok("with a four-digit code", /^[0-9]{4}$/.test(placed?.pickupCode ?? ""), placed?.pickupCode);
  ok("ready time is the prep time, with no ride",
    Math.abs(new Date(placed?.estimatedDeliveryTime).getTime() - (before + 30 * 60_000)) < 10_000, placed?.estimatedDeliveryTime);

  const free = await call("POST", "/api/admin/promo-codes", token(admin), { code: "FREEDEL", type: "free_delivery", currency: "RSD" });
  await call("POST", "/api/admin/promo-codes", token(admin), { code: "TENOFF", type: "percentage", value: 10, currency: "RSD" });
  r = await call("POST", "/api/promo/validate", customerToken, { code: "FREEDEL", restaurantId: String(a.restaurant._id), fulfillment: "pickup" });
  ok("free delivery codes do not apply to pickup", free.status === 201 && r.status === 400 && r.body?.code === "PROMO_NOT_FOR_PICKUP", `${free.status} ${r.status} ${r.body?.code}`);
  r = await order(a, { fulfillment: "pickup", promoCode: "TENOFF" });
  const promoOrder = r.body?.data?.order;
  ok("a percentage code stacks with the pickup discount", r.status === 201 && promoOrder?.discount === 100.5 && promoOrder.pickupDiscount === 100.5 &&
    promoOrder.total === 1005 + 150 - 201, `${r.status} ${r.body?.code} ${promoOrder?.total}`);

  console.log("\nthe kitchen");
  const id = placed?._id;
  r = await call("PATCH", `/api/restaurant/orders/${id}/confirm`, a.token, { estimatedPreparationTime: 20 });
  ok("accepting sets a ready time with no ride", Math.abs(new Date(r.body?.data?.order?.estimatedDeliveryTime).getTime() - (Date.now() + 20 * 60_000)) < 10_000,
    r.body?.data?.order?.estimatedDeliveryTime);
  await call("PATCH", `/api/restaurant/orders/${id}/status`, a.token, { status: "preparing" });
  r = await call("PATCH", `/api/restaurant/orders/${id}/status`, a.token, { status: "ready" });
  ok("marked ready", r.status === 200 && r.body?.data?.order?.status === "ready", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
  await new Promise((resolve) => setTimeout(resolve, 300));
  const note = await Notification.findOne({ order: id, type: "order_ready" }).lean();
  ok("the customer is told to come and show the code", note?.message?.includes?.(placed.pickupCode) || note?.body?.includes?.(placed.pickupCode) ||
    JSON.stringify(note ?? {}).includes(placed.pickupCode), JSON.stringify(note).slice(0, 200));
  r = await call("GET", "/api/courier/available", courierToken);
  const pool = JSON.stringify(r.body);
  ok("couriers never see it", r.status === 200 && !pool.includes(String(id)), pool.slice(0, 160));
  r = await call("PATCH", `/api/courier/${id}/accept`, courierToken);
  ok("and cannot claim it", r.status >= 400 && (await Order.findById(id).lean()).courier === null, String(r.status));

  r = await call("PATCH", `/api/restaurant/orders/${id}/collected`, b.token);
  ok("another restaurant cannot mark it collected", r.status === 404, String(r.status));
  r = await call("PATCH", `/api/restaurant/orders/${id}/collected`, a.token);
  const done = r.body?.data?.order;
  ok("the seller marks it collected", r.status === 200 && done?.status === "delivered" && done.collectedAt && done.deliveredAt, `${r.status} ${done?.status}`);
  r = await call("PATCH", `/api/restaurant/orders/${id}/collected`, a.token);
  ok("only once", r.status === 409);
  const stored = await Order.findById(id).lean();
  ok("the restaurant earns the subtotal less its pickup discount", restaurantEarningsOf(stored) === 904.5, String(restaurantEarningsOf(stored)));
  ok("the platform keeps the service fee", platformEarningsOf(stored) === 150);
  const today = new Date().toISOString().slice(0, 10);
  r = await call("GET", `/api/restaurants/${a.restaurant._id}/analytics?preset=today`, a.token);
  ok("analytics count it net of the discount", r.body?.data?.summary?.revenue === 904.5 && r.body.data.summary.discounts >= 100.5,
    JSON.stringify(r.body?.data?.summary).slice(0, 200) + today);

  console.log("\na delivery order cannot be collected");
  await clearCart();
  r = await order(a, { deliveryAddressId: String(address._id) });
  const deliveryId = r.body?.data?.order?._id;
  ok("a delivery order still has its fee", r.status === 201 && r.body.data.order.deliveryFee === 250 && r.body.data.order.fulfillment === "delivery",
    `${r.status} ${r.body?.code}`);
  await call("PATCH", `/api/restaurant/orders/${deliveryId}/confirm`, a.token, {});
  await call("PATCH", `/api/restaurant/orders/${deliveryId}/status`, a.token, { status: "preparing" });
  await call("PATCH", `/api/restaurant/orders/${deliveryId}/status`, a.token, { status: "ready" });
  r = await call("PATCH", `/api/restaurant/orders/${deliveryId}/collected`, a.token);
  ok("collecting a delivery order is refused", r.status === 409, String(r.status));

  console.log("\nnot collected");
  const promoId = promoOrder?._id;
  await call("PATCH", `/api/restaurant/orders/${promoId}/confirm`, a.token, {});
  await call("PATCH", `/api/restaurant/orders/${promoId}/status`, a.token, { status: "preparing" });
  await call("PATCH", `/api/restaurant/orders/${promoId}/status`, a.token, { status: "ready" });
  ok("a fresh one is left alone", (await closeUncollectedPickups(new Date())) === 0);
  const closed = await closeUncollectedPickups(new Date(Date.now() + 91 * 60_000));
  const noShow = await Order.findById(promoId).lean();
  ok("after 90 minutes at the counter it is closed as not collected",
    closed === 1 && noShow.status === "cancelled" && noShow.cancellationReason === PICKUP_NOT_COLLECTED_REASON && noShow.cancelledBy === "restaurant");

  console.log("\nscheduled pickup");
  const restaurantDoc = await Restaurant.findById(a.restaurant._id).lean();
  const pickupSlot = firstDeliverySlot(schedulingInputs(restaurantDoc, "pickup"));
  await clearCart();
  r = await order(a, { fulfillment: "pickup", scheduledFor: pickupSlot.toISOString() });
  const scheduled = await Order.findById(r.body?.data?.order?._id).lean();
  ok("a booked pickup reaches the kitchen prep time before, with no ride",
    r.status === 201 && scheduled?.status === "scheduled" && scheduled.releaseAt.getTime() === pickupSlot.getTime() - 30 * 60_000,
    `${r.status} ${r.body?.code} ${scheduled?.releaseAt?.toISOString()}`);

  await call("PUT", "/api/restaurant/pickup", a.token, { enabled: false, discountPercent: 10 });
  await clearCart();
  r = await order(a, { fulfillment: "pickup" });
  ok("turning pickup off stops new pickup orders", r.body?.code === "PICKUP_UNAVAILABLE");
} finally {
  child.kill();
  await mongoose.disconnect();
  await replSet.stop();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
