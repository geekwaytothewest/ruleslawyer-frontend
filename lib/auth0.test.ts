/** @jest-environment node */
import { Auth0Client } from "@auth0/nextjs-auth0/server";

jest.mock("@auth0/nextjs-auth0/server", () => ({ Auth0Client: jest.fn() }), {
  virtual: true,
});

describe("auth0 client", () => {
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });

  it("requests the API audience and keeps a two-week session cookie on every path", async () => {
    process.env = { ...env, AUTH0_AUDIENCE: "https://api.test" };
    await import("@/lib/auth0");

    expect(Auth0Client).toHaveBeenCalledWith(
      expect.objectContaining({
        authorizationParameters: { audience: "https://api.test" },
        session: {
          inactivityDuration: 604800, // 7 days
          absoluteDuration: 1209600, // 14 days
          cookie: { path: "/" },
        },
        onCallback: expect.any(Function),
      })
    );
  });
});
