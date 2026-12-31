/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";
import { proxy } from "@/proxy";
import { auth0 } from "@/lib/auth0";

jest.mock("@/lib/auth0", () => ({
  auth0: {
    middleware: jest.fn(),
    getSession: jest.fn(),
    getAccessToken: jest.fn(),
  },
}));

const middleware = auth0.middleware as jest.Mock;
const getSession = auth0.getSession as jest.Mock;
const getAccessToken = auth0.getAccessToken as jest.Mock;

const request = (path: string) => new NextRequest(`https://app.test${path}`);

const accessTokenError = () =>
  Object.assign(new Error("expired"), { name: "AccessTokenError" });

describe("proxy", () => {
  let authResponse: NextResponse;

  beforeEach(() => {
    authResponse = NextResponse.next();
    middleware.mockReset().mockResolvedValue(authResponse);
    getSession.mockReset().mockResolvedValue({ user: { sub: "auth0|1" } });
    getAccessToken.mockReset().mockResolvedValue({ token: "tok" });
  });

  it.each(["/", "/privacy", "/auth/login", "/dashboards"])(
    "leaves %s to the Auth0 middleware",
    async (path) => {
      expect(await proxy(request(path))).toBe(authResponse);
      expect(getAccessToken).not.toHaveBeenCalled();
    }
  );

  it.each(["/dashboard", "/dashboard/plays", "/qr/abc"])(
    "refreshes the token for %s onto the response, so it's saved",
    async (path) => {
      const req = request(path);
      expect(await proxy(req)).toBe(authResponse);
      expect(getAccessToken).toHaveBeenCalledWith(req, authResponse);
    }
  );

  it.each(["/dashboard/plays?a=1", "/qr/abc"])(
    "sends %s to login when the token can't be refreshed",
    async (path) => {
      getAccessToken.mockRejectedValue(accessTokenError());
      const res = await proxy(request(path));
      expect(res.headers.get("location")).toBe(
        `https://app.test/auth/login?returnTo=${encodeURIComponent(path)}`
      );
    }
  );

  it("sends a signed-out visitor from the dashboard to login", async () => {
    getSession.mockResolvedValue(null);
    const res = await proxy(request("/dashboard/plays"));
    expect(res.headers.get("location")).toBe(
      "https://app.test/auth/login?returnTo=%2Fdashboard%2Fplays"
    );
    expect(getAccessToken).not.toHaveBeenCalled();
  });

  it("lets a signed-out visitor see the QR page", async () => {
    getSession.mockResolvedValue(null);
    expect(await proxy(request("/qr/abc"))).toBe(authResponse);
  });

  it("doesn't send the user to login for other errors", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation();
    getAccessToken.mockRejectedValue(new Error("discovery failed"));
    expect(await proxy(request("/dashboard/plays"))).toBe(authResponse);
    consoleError.mockRestore();
  });
});
