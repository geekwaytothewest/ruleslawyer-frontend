import { render, screen } from "@testing-library/react";
import BadgesPage from "@/app/dashboard/badges/page";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";
import type { AttendeeWithConvention } from "@/types/models";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
jest.mock("@/utilities/backendFetch", () => jest.fn());

const getSession = auth0.getSession as jest.Mock;
const fetchMock = backendFetch as jest.Mock;

function badge(
  id: number,
  conventionName: string,
  badgeNumber: string
): AttendeeWithConvention {
  return {
    id,
    conventionId: id,
    convention: { id, name: conventionName },
    badgeName: "Ada Lovelace",
    badgeNumber,
    email: null,
    pronouns: null,
  } as unknown as AttendeeWithConvention;
}

function respond(body: AttendeeWithConvention[], ok = true, status = 200) {
  fetchMock.mockResolvedValue({ ok, status, json: async () => body });
}

async function renderPage() {
  render(await BadgesPage());
}

describe("Badges page", () => {
  beforeEach(() => {
    getSession.mockReset();
    fetchMock.mockReset();
    getSession.mockResolvedValue({ user: { email: "ada+con@test.dev" } });
  });

  // As "me", not by the session's email, which can differ from the stored one.
  it("fetches the signed-in user's badges as me", async () => {
    respond([]);
    await renderPage();
    expect(fetchMock).toHaveBeenCalledWith("GET", "/user/me/badges");
  });

  it("shows a card per badge, in the order the API sends them", async () => {
    respond([
      badge(2, "Geekway 2026", "202"),
      badge(1, "Geekway 2025", "101"),
    ]);
    await renderPage();

    expect(
      screen.getAllByRole("article").map((a) => a.getAttribute("aria-label"))
    ).toEqual(["Geekway 2026 badge #202", "Geekway 2025 badge #101"]);
  });

  it("says so when the user has no badges", async () => {
    respond([]);
    await renderPage();

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "No badges linked to your account yet. Scan the QR code on the back of your badge when you pick it up at the convention."
      )
    ).toBeInTheDocument();
  });

  it("throws to the error boundary when the request fails", async () => {
    respond([], false, 500);
    await expect(BadgesPage()).rejects.toThrow("HTTP 500");
  });

  it("asks a signed-out visitor to sign in without fetching", async () => {
    getSession.mockResolvedValue(null);
    await renderPage();

    expect(screen.getByText("Sign in to see your badges.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
