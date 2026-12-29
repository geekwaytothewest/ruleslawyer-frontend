/** @jest-environment node */
import { onCallback } from "@/lib/auth-callback";

type CallbackError = Parameters<typeof onCallback>[0];

const appBaseUrl = "https://app.test";
const denied = (message: string) =>
  Object.assign(new Error("An error occurred during the authorization flow."), {
    code: "authorization_error",
    cause: Object.assign(new Error(message), { code: "access_denied" }),
  }) as CallbackError;

const location = async (error: CallbackError, ctx: Parameters<typeof onCallback>[1]) =>
  (await onCallback(error, ctx, null)).headers.get("location");

describe("onCallback", () => {
  const env = process.env;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    process.env = { ...env, APP_BASE_URL: "https://env.test" };
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    process.env = env;
    consoleError.mockRestore();
  });

  it("returns to the requested page after a login", async () => {
    expect(await location(null, { appBaseUrl, returnTo: "/qr/ABC?x=1" })).toBe(
      "https://app.test/qr/ABC?x=1"
    );
    expect(await location(null, { appBaseUrl })).toBe("https://app.test/");
  });

  it("never leaves the site", async () => {
    expect(await location(null, { appBaseUrl, returnTo: "//evil.test" })).toBe(
      "https://app.test//evil.test"
    );
  });

  it.each([
    "email_not_verified: Please verify your email address before signing in.",
    "Please verify your email address before signing in. Check your inbox for the verification link.",
  ])("sends an unverified email to the verify page: %s", async (message) => {
    expect(await location(denied(message), { appBaseUrl, returnTo: "/qr/ABC" })).toBe(
      "https://app.test/verify-email?returnTo=%2Fqr%2FABC"
    );
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("logs any other failure and sends it to the error page", async () => {
    expect(await location(denied("Blocked"), { appBaseUrl, returnTo: "/qr/ABC" })).toBe(
      "https://app.test/login-error?returnTo=%2Fqr%2FABC"
    );
    expect(consoleError).toHaveBeenCalled();
  });

  it("falls back to APP_BASE_URL when the login state is gone", async () => {
    const error = Object.assign(new Error("invalid"), { code: "invalid_state" }) as CallbackError;
    expect(await location(error, {})).toBe("https://env.test/login-error");
  });

  it("handles a base path without doubling it", async () => {
    process.env.NEXT_PUBLIC_BASE_PATH = "/library";
    const ctx = { appBaseUrl, returnTo: "/library/qr/ABC" };
    expect(await location(null, ctx)).toBe("https://app.test/library/qr/ABC");
    expect(await location(denied("email_not_verified: x"), ctx)).toBe(
      "https://app.test/library/verify-email?returnTo=%2Fqr%2FABC"
    );
  });
});
