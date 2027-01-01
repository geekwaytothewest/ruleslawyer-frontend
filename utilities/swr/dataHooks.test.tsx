import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { CollectionWithCount, ConventionWithCollections } from "@/types/models";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import { useCollection } from "@/utilities/swr/useCollection";
import { preloadConvention, useConvention } from "@/utilities/swr/useConvention";

jest.mock("@/utilities/swr/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/utilities/frontendFetch", () => jest.fn());

const fetchMock = frontendFetch as jest.Mock;
const signIn = (token?: string) =>
  (useAuth as jest.Mock).mockReturnValue({ data: { token } });

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
    {children}
  </SWRConfig>
);

beforeEach(() => {
  fetchMock.mockReset();
  signIn("tok");
});

describe("useCollection", () => {
  it("fetches the collection by id when it isn't given one", async () => {
    fetchMock.mockResolvedValue({ json: async () => ({ id: 3, name: "Fetched" }) });
    const { result } = renderHook(() => useCollection(3), { wrapper });

    expect(result.current).toMatchObject({ collection: null, isLoading: true });
    await waitFor(() => expect(result.current.collection?.name).toBe("Fetched"));
    expect(result.current.isLoading).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith("GET", "/collection/3", null, "tok");
  });

  it("uses a given collection without fetching, until refreshed", async () => {
    fetchMock.mockResolvedValue({ json: async () => ({ id: 3, name: "Fresh" }) });
    const given = { id: 3, name: "Given" } as CollectionWithCount;
    const { result } = renderHook(() => useCollection(3, given), { wrapper });

    expect(result.current).toMatchObject({ collection: given, isLoading: false });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.mutate();
    });
    expect(result.current.collection?.name).toBe("Fresh");
  });

  it("counts waiting for the token as loading", () => {
    signIn(undefined);
    const { result } = renderHook(() => useCollection(3), { wrapper });

    expect(result.current.isLoading).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("useConvention", () => {
  it("shows the given header at once, then fills in the rest", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ id: 5, name: "Geekway", collections: [{ id: 1 }] }),
    });
    const header = { id: 5, name: "Geekway" } as ConventionWithCollections;
    const { result } = renderHook(() => useConvention(5, header), { wrapper });

    expect(result.current).toMatchObject({ convention: header, isLoading: false });
    await waitFor(() => expect(result.current.convention?.collections).toHaveLength(1));
  });

  it("keeps the given header when the convention can't be loaded", async () => {
    const json = jest.fn(async () => ({ statusCode: 403 }));
    fetchMock.mockResolvedValue({ ok: false, status: 403, json });
    const header = { id: 5, name: "Geekway" } as ConventionWithCollections;
    const { result } = renderHook(() => useConvention(5, header), { wrapper });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current.convention).toBe(header);
    expect(json).not.toHaveBeenCalled();
  });

  it("counts waiting for the token as loading", () => {
    signIn(undefined);
    const { result } = renderHook(() => useConvention(5), { wrapper });

    expect(result.current).toMatchObject({ convention: null, isLoading: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // preload() uses SWR's own cache, so no wrapper, and an id used nowhere else.
  it("reuses a preloaded convention instead of asking again", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 905, name: "Preloaded" }) });
    preloadConvention(905, "tok");
    expect(fetchMock).toHaveBeenCalledWith("GET", "/con/905", null, "tok");

    const { result } = renderHook(() => useConvention(905));
    await waitFor(() => expect(result.current.convention?.name).toBe("Preloaded"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("preloads nothing without a token", () => {
    preloadConvention(906, undefined);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
