import { render, screen } from "@testing-library/react";
import QrCodePage from "@/app/qr/[qrCode]/page";
import { redirect } from "next/navigation";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
jest.mock("@/utilities/backendFetch", () => jest.fn());
// Real redirect() throws to abort rendering; mirror that so the page stops.
jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
// The shared __mocks__ stub only exposes useUser; the page also wraps the form
// in Auth0Provider.
jest.mock("@auth0/nextjs-auth0", () => ({
  Auth0Provider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
// Profile is an async server component (it reads the session itself), which
// RTL can't render — stub it and assert on the props it receives.
jest.mock("@/components/ui/profile", () => ({
  __esModule: true,
  default: ({ returnTo }: { returnTo?: string }) => (
    <div data-testid="profile" data-return-to={returnTo} />
  ),
}));
jest.mock("@/components/registration/registration-form", () => ({
  __esModule: true,
  default: ({ qrCode }: { qrCode: string }) => (
    <div data-testid="registration-form" data-qr-code={qrCode} />
  ),
}));

const getSession = auth0.getSession as jest.Mock;
const fetchMock = backendFetch as jest.Mock;
const redirectMock = redirect as unknown as jest.Mock;

const badgesResponse = (badges: unknown[]) => ({
  ok: true,
  json: async () => badges,
});

async function renderPage(qrCode: string) {
  const ui = await QrCodePage({ params: Promise.resolve({ qrCode }) });
  render(ui);
}

describe("QR code page", () => {
  beforeEach(() => {
    getSession.mockReset();
    fetchMock.mockReset();
    redirectMock.mockClear();
  });

  it("shows the sign-in block, returning to this QR page, when logged out", async () => {
    getSession.mockResolvedValue(null);

    await renderPage("4WLCDW1RJ7SY");

    expect(screen.getByTestId("profile")).toHaveAttribute(
      "data-return-to",
      "/qr/4WLCDW1RJ7SY"
    );
    expect(screen.queryByTestId("registration-form")).not.toBeInTheDocument();
  });

  it("URL-encodes the QR code in the return path", async () => {
    getSession.mockResolvedValue(null);

    await renderPage("a b/c");

    expect(screen.getByTestId("profile")).toHaveAttribute(
      "data-return-to",
      "/qr/a%20b%2Fc"
    );
  });

  it("does not look up badges when logged out", async () => {
    getSession.mockResolvedValue(null);

    await renderPage("4WLCDW1RJ7SY");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("redirects to the dashboard when this QR code is already the user's badge", async () => {
    getSession.mockResolvedValue({ user: { email: "u+1@test.dev" } });
    fetchMock.mockResolvedValue(
      badgesResponse([
        { id: 1, registrationCode: "OTHERCODE" },
        { id: 2, registrationCode: "4WLCDW1RJ7SY" },
      ])
    );

    await expect(renderPage("4WLCDW1RJ7SY")).rejects.toThrow("NEXT_REDIRECT");

    expect(fetchMock).toHaveBeenCalledWith("GET", "/user/u%2B1%40test.dev/badges");
    expect(redirectMock).toHaveBeenCalledWith("/dashboard");
  });

  it("shows the form when the user's badges don't include this QR code", async () => {
    getSession.mockResolvedValue({ user: { email: "u@test.dev" } });
    fetchMock.mockResolvedValue(badgesResponse([{ id: 1, registrationCode: "OTHERCODE" }]));

    await renderPage("4WLCDW1RJ7SY");

    expect(redirectMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("registration-form")).toBeInTheDocument();
  });

  it.each([
    ["a non-2xx response", () => fetchMock.mockResolvedValue({ ok: false, status: 500 })],
    ["a network failure", () => fetchMock.mockRejectedValue(new Error("down"))],
  ])("falls back to the form on %s", async (_label, arrange) => {
    getSession.mockResolvedValue({ user: { email: "u@test.dev" } });
    arrange();

    await renderPage("4WLCDW1RJ7SY");

    expect(redirectMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("registration-form")).toBeInTheDocument();
  });

  it("shows the registration form with the QR code when logged in", async () => {
    getSession.mockResolvedValue({ user: { email: "u@test.dev" } });
    fetchMock.mockResolvedValue(badgesResponse([]));

    await renderPage("4WLCDW1RJ7SY");

    expect(screen.getByTestId("registration-form")).toHaveAttribute(
      "data-qr-code",
      "4WLCDW1RJ7SY"
    );
    expect(screen.queryByTestId("profile")).not.toBeInTheDocument();
  });
});
