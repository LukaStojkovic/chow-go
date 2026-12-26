import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import { axiosInstance } from "@/lib/axios";
import { axiosError, createTestQueryClient, createWrapper } from "@/test/utils";
import { useMarkCollected } from "./useMarkCollected";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/axios", () => ({ axiosInstance: { patch: vi.fn() } }));

let queryClient;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  queryClient = createTestQueryClient();
});

describe("useMarkCollected", () => {
  it("patches the collected endpoint and refreshes the order board", async () => {
    axiosInstance.patch.mockResolvedValue({ data: { status: "success", data: { order: { _id: "o1" } } } });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useMarkCollected(), { wrapper: createWrapper(queryClient) });

    act(() => result.current.markCollected("o1"));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Order marked as collected."));
    expect(axiosInstance.patch).toHaveBeenCalledWith("/restaurant/orders/o1/collected");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["restaurantOrders"] });
  });

  it("shows the server's refusal", async () => {
    axiosInstance.patch.mockRejectedValue(axiosError(409, { message: "Only a ready pickup order can be collected" }));
    const { result } = renderHook(() => useMarkCollected(), { wrapper: createWrapper(queryClient) });

    act(() => result.current.markCollected("o1"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Only a ready pickup order can be collected"));
  });
});
