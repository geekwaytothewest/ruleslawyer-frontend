import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import Home from "@/app/page";
import { auth0 } from "@/lib/auth0";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));

// Real redirect() throws to abort rendering; mirror that so the page stops.
jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

jest.mock("@/components/ui/profile", () => ({
  __esModule: true,
  default: () => <div data-testid="profile" />,
}));

const getSession = auth0.getSession as jest.Mock;

describe("Home page", () => {
  beforeEach(() => {
    getSession.mockReset();
    (redirect as unknown as jest.Mock).mockClear();
  });

  it("redirects signed-in users to the plays tab", async () => {
    getSession.mockResolvedValue({ user: { email: "u@test.dev" } });

    await expect(Home()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/dashboard/plays");
  });

  it("shows the landing page to signed-out users", async () => {
    getSession.mockResolvedValue(null);

    render(await Home());

    expect(screen.getByTestId("profile")).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });
});
