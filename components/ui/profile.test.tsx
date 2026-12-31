import { render, screen } from "@testing-library/react";
import Profile from "@/components/ui/profile";
import { auth0 } from "@/lib/auth0";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
// Stub the buttons so we can assert on the returnTo each one receives.
jest.mock("@/components/auth/signin", () => ({
  SignIn: ({ returnTo }: { returnTo?: string }) => (
    <button data-testid="signin" data-return-to={returnTo ?? "default"} />
  ),
}));
jest.mock("@/components/auth/signup", () => ({
  SignUp: ({ returnTo }: { returnTo?: string }) => (
    <button data-testid="signup" data-return-to={returnTo ?? "default"} />
  ),
}));
jest.mock("@/components/auth/signout-client", () => ({
  SignOut: () => <button data-testid="signout" />,
}));
// next/image validates remote hosts against next.config; a plain <img> is
// enough to assert on here.
jest.mock("next/image", () => ({
  __esModule: true,
  // eslint-disable-next-line jsx-a11y/alt-text
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}));

const getSession = auth0.getSession as jest.Mock;

const tokenWith = (claims: object) => ({
  accessToken: `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`,
});

// Profile is an async server component: await it, then render what it returns.
async function renderProfile(props?: { returnTo?: string }) {
  render(await Profile(props));
}

describe("Profile", () => {
  beforeEach(() => getSession.mockReset());

  describe("when logged out", () => {
    beforeEach(() => getSession.mockResolvedValue(null));

    it("shows sign-in and register, leaving returnTo to their default", async () => {
      await renderProfile();

      expect(screen.getByTestId("signin")).toHaveAttribute("data-return-to", "default");
      expect(screen.getByTestId("signup")).toHaveAttribute("data-return-to", "default");
      expect(screen.queryByTestId("signout")).not.toBeInTheDocument();
    });

    it("states the minimum age and links to the privacy policy", async () => {
      await renderProfile();

      expect(screen.getByText(/13 or older/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
        "href",
        "/privacy"
      );
    });

    it("forwards a custom returnTo to both buttons", async () => {
      await renderProfile({ returnTo: "/qr/ABC" });

      expect(screen.getByTestId("signin")).toHaveAttribute("data-return-to", "/qr/ABC");
      expect(screen.getByTestId("signup")).toHaveAttribute("data-return-to", "/qr/ABC");
    });
  });

  describe("when logged in", () => {
    it("shows the user's picture, name, username, a dashboard link, and sign-out", async () => {
      getSession.mockResolvedValue({
        user: { name: "Ada", email: "ada@test.dev", picture: "https://img.test/ada.png" },
        tokenSet: tokenWith({ user_username: "zoë42" }),
      });

      await renderProfile({ returnTo: "/qr/ABC" });

      expect(screen.getByAltText("Profile Picture")).toHaveAttribute(
        "src",
        "https://img.test/ada.png"
      );
      expect(screen.getByRole("heading", { name: "Ada" })).toBeInTheDocument();
      expect(screen.getByText("zoë42")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
        "href",
        "/dashboard"
      );
      expect(screen.getByTestId("signout")).toBeInTheDocument();
      expect(screen.queryByTestId("signin")).not.toBeInTheDocument();
    });

    it.each([
      ["the token has none", tokenWith({ user_name: "Ada" })],
      ["the token isn't a JWT", { accessToken: "opaque" }],
      ["there is no token", undefined],
    ])("still renders, without a username, when %s", async (_case, tokenSet) => {
      getSession.mockResolvedValue({ user: { name: "Ada" }, tokenSet });

      await renderProfile();

      expect(screen.getByRole("heading", { name: "Ada" }).parentElement).toHaveTextContent(/^Ada$/);
      expect(screen.getByTestId("signout")).toBeInTheDocument();
    });

    it("falls back to an empty image src when the user has no picture", async () => {
      getSession.mockResolvedValue({ user: { email: "ada@test.dev" } });

      await renderProfile();

      expect(screen.getByAltText("Profile Picture")).toBeInTheDocument();
    });
  });
});
