import { render, screen, within } from "@testing-library/react";
import PrizesPage from "@/app/dashboard/prizes/page";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";
import type { Prize } from "@/types/models";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
jest.mock("@/utilities/backendFetch", () => jest.fn());
jest.mock("@/components/prize/prize-notifications", () => ({
  __esModule: true,
  default: () => <p>Prize notifications</p>,
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

const getSession = auth0.getSession as jest.Mock;
const fetchMock = backendFetch as jest.Mock;

const prize = (
  id: number,
  game: string,
  convention: { id: number; name: string },
  type: Prize["draw"]["type"] = "PLAY_AND_WIN"
) =>
  ({
    id,
    draw: { type, certifiedAt: "2026-05-17T18:00:00Z" },
    copy: {
      id,
      barcodeLabel: `C${id}`,
      game: { id, name: game },
      collection: { id: 1, name: "Prize Pool" },
    },
    attendee: { badgeNumber: "101", convention },
  }) as unknown as Prize;

const respond = (body: Prize[], ok = true, status = 200) =>
  fetchMock.mockResolvedValue({ ok, status, json: async () => body });

const renderPage = async () => render(await PrizesPage());

describe("Prizes page", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    getSession.mockResolvedValue({ user: { email: "ada@test.dev" } });
  });

  it("shows the signed-in user's prizes by convention", async () => {
    const prime = { id: 2, name: "Geekway 2026" };
    const mini = { id: 1, name: "Geekway Mini" };
    respond([
      prize(3, "Azul", prime),
      prize(2, "Root", mini, "DOOR_PRIZES"),
      prize(1, "Catan", prime),
    ]);
    await renderPage();

    expect(fetchMock).toHaveBeenCalledWith("GET", "/user/me/prizes");
    expect(
      screen.getAllByRole("region").map((region) => [
        within(region).getByRole("heading").textContent,
        within(region)
          .getAllByRole("article")
          .map((card) => card.getAttribute("aria-label")),
      ])
    ).toEqual([
      ["Geekway 2026", ["Prize: Azul", "Prize: Catan"]],
      ["Geekway Mini", ["Prize: Root"]],
    ]);

    const root = within(screen.getByRole("article", { name: "Prize: Root" }));
    for (const text of ["Door Prizes", "Prize Pool", "C2", "#101"]) {
      expect(root.getByText(text)).toBeInTheDocument();
    }
  });

  it("says so when there are none", async () => {
    respond([]);
    await renderPage();
    expect(screen.getByText(/^No prizes yet/)).toBeInTheDocument();
    // Offered before a win, which is when it's useful.
    expect(screen.getByText("Prize notifications")).toBeInTheDocument();
  });

  it("throws to the error boundary when the request fails", async () => {
    respond([], false, 500);
    await expect(PrizesPage()).rejects.toThrow("HTTP 500");
  });

  it("asks a signed-out visitor to sign in without fetching", async () => {
    getSession.mockResolvedValue(null);
    await renderPage();
    expect(screen.getByText("Sign in to see your prizes.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
