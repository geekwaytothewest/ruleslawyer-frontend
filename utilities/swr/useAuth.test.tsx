import { renderHook, waitFor } from "@testing-library/react";
import { useUser } from "@auth0/nextjs-auth0";
import useSWR from "swr";
import { useAuth } from "@/utilities/swr/useAuth";
import { loginUrl } from "@/components/auth/login-url";

jest.mock("swr");
// jsdom won't let us observe window.location.href assignments, so spy on the
// URL builder instead. A hash URL keeps jsdom from logging "not implemented".
jest.mock("@/components/auth/login-url", () => ({
  loginUrl: jest.fn(() => "#login"),
}));
// @auth0/nextjs-auth0 is auto-mocked via <rootDir>/__mocks__ (its package ships
// only an ESM export condition jest's CJS resolver can't load), exposing a
// shared useUser jest.fn() this suite drives directly.

const useUserMock = useUser as jest.Mock;
const useSWRMock = useSWR as jest.Mock;

describe("useAuth", () => {
  beforeEach(() => {
    useUserMock.mockReset();
    useSWRMock.mockReset();
  });

  it("reports 'loading' while auth0 is resolving and skips the token request", () => {
    useUserMock.mockReturnValue({ user: undefined, isLoading: true });
    useSWRMock.mockReturnValue({ data: undefined });

    const { result } = renderHook(() => useAuth());

    expect(result.current.status).toBe("loading");
    // No user yet -> SWR key is null so no token fetch fires.
    expect(useSWRMock.mock.calls[0][0]).toBeNull();
    expect(result.current.data.token).toBeUndefined();
  });

  it("reports 'unauthenticated' when loading finishes with no user", () => {
    useUserMock.mockReturnValue({ user: undefined, isLoading: false });
    useSWRMock.mockReturnValue({ data: undefined });

    const { result } = renderHook(() => useAuth());

    expect(result.current.status).toBe("unauthenticated");
    expect(useSWRMock.mock.calls[0][0]).toBeNull();
  });

  it("reports 'authenticated' and builds the token key once a user exists", () => {
    const user = { email: "u@test.dev" };
    useUserMock.mockReturnValue({ user, isLoading: false });
    useSWRMock.mockReturnValue({ data: { token: "tok" } });

    const { result } = renderHook(() => useAuth());

    expect(result.current.status).toBe("authenticated");
    // Key is the SDK access-token endpoint, optionally prefixed by NEXT_PUBLIC_BASE_PATH.
    expect(useSWRMock.mock.calls[0][0]).toMatch(/\/auth\/access-token$/);
    expect(result.current.data).toEqual({ token: "tok", user });
  });

  describe("when the token request fails", () => {
    const { default: realUseSWR, SWRConfig } =
      jest.requireActual<typeof import("swr")>("swr");
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
    );
    const loginUrlMock = loginUrl as jest.Mock;
    const originalFetch = global.fetch;
    const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

    const failWith = (status: number) => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status,
        json: async () => ({ error: { code: "missing_refresh_token" } }),
      });
    };

    beforeEach(() => {
      loginUrlMock.mockClear();
      useSWRMock.mockImplementation(realUseSWR);
      useUserMock.mockReturnValue({
        user: { email: "u@test.dev" },
        isLoading: false,
      });
    });

    afterEach(() => {
      global.fetch = originalFetch;
      if (originalBasePath === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
      else process.env.NEXT_PUBLIC_BASE_PATH = originalBasePath;
      window.history.replaceState(null, "", "/");
    });

    it("sends the user to log in on a 401, returning to the current page", async () => {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
      window.history.replaceState(null, "", "/dashboard/games?page=2");
      failWith(401);

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() =>
        expect(loginUrlMock).toHaveBeenCalledWith("/dashboard/games?page=2")
      );
      expect(loginUrlMock).toHaveBeenCalledTimes(1);
      expect(result.current.data.token).toBeUndefined();
    });

    it("strips the base path, which loginUrl adds back", async () => {
      process.env.NEXT_PUBLIC_BASE_PATH = "/library";
      window.history.replaceState(null, "", "/library/dashboard");
      failWith(401);

      renderHook(() => useAuth(), { wrapper });

      await waitFor(() =>
        expect(loginUrlMock).toHaveBeenCalledWith("/dashboard")
      );
    });

    it("does not redirect on other errors", async () => {
      failWith(500);
      let error: unknown;
      useSWRMock.mockImplementation((...args: Parameters<typeof realUseSWR>) => {
        const response = realUseSWR(...args);
        error = response.error;
        return response;
      });

      renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(error).toBeDefined());
      expect(loginUrlMock).not.toHaveBeenCalled();
    });
  });
});
