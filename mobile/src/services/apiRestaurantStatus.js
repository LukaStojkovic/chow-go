import { api } from "@/api/client";

export async function getRestaurantStatus() {
  const { data } = await api.get("/restaurant/status");
  return data.data;
}

export async function setRestaurantStatus(body) {
  const { data } = await api.post("/restaurant/status", body);
  return data.data;
}

export async function getPickupSettings() {
  const { data } = await api.get("/restaurant/pickup");
  return data.data;
}

export async function setPickupSettings(body) {
  const { data } = await api.put("/restaurant/pickup", body);
  return data.data;
}
