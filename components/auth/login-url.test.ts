import { loginUrl, returnToParam } from "@/components/auth/login-url";

describe("loginUrl", () => {
  const original = process.env.NEXT_PUBLIC_BASE_PATH;

  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = original;
  });

  describe("without a base path", () => {
    beforeEach(() => {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
    });

    it("returns to the plays page by default", () => {
      expect(loginUrl()).toBe("/auth/login?returnTo=%2Fdashboard%2Fplays");
    });

    it("returns to a custom path, URL-encoded", () => {
      expect(loginUrl("/qr/4WLCDW1RJ7SY")).toBe(
        "/auth/login?returnTo=%2Fqr%2F4WLCDW1RJ7SY"
      );
    });

    it("adds the signup screen hint for registration", () => {
      expect(loginUrl("/qr/ABC", { signup: true })).toBe(
        "/auth/login?screen_hint=signup&returnTo=%2Fqr%2FABC"
      );
    });

    it("double-encodes an already-encoded return path so it survives the redirect", () => {
      expect(loginUrl("/qr/a%20b")).toBe("/auth/login?returnTo=%2Fqr%2Fa%2520b");
    });
  });

  describe("with a base path", () => {
    beforeEach(() => {
      process.env.NEXT_PUBLIC_BASE_PATH = "/library";
    });

    it("prefixes both the login route and the return path", () => {
      expect(loginUrl("/qr/ABC")).toBe(
        "/library/auth/login?returnTo=%2Flibrary%2Fqr%2FABC"
      );
    });

    it("prefixes the signup variant too", () => {
      expect(loginUrl(undefined, { signup: true })).toBe(
        "/library/auth/login?screen_hint=signup&returnTo=%2Flibrary%2Fdashboard%2Fplays"
      );
    });
  });
});

describe("returnToParam", () => {
  it("keeps an app path", () => {
    expect(returnToParam("/qr/ABC?x=1")).toBe("/qr/ABC?x=1");
  });

  it.each([undefined, "", "dashboard", "https://evil.test", "//evil.test", "/\\evil.test", ["/a"]])(
    "ignores %j",
    (value) => {
      expect(returnToParam(value)).toBeUndefined();
    }
  );
});
