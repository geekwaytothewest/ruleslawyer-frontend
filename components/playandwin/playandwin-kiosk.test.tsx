import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import PlayAndWinKiosk from "@/components/playandwin/playandwin-kiosk";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import {
  toastBadgeLookupError,
  toastBadgeLookupNetworkError,
  toastPlaySubmitError,
} from "@/utilities/toastFetchError";

jest.mock("@/utilities/swr/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastBadgeLookupError: jest.fn(),
  toastBadgeLookupNetworkError: jest.fn(),
  toastNetworkError: jest.fn(),
  toastPlaySubmitError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const refreshToken = jest.fn();

const BASE = "/playAndWin/con/5";
const ada = { id: 7, badgeName: "Ada", badgeNumber: "101" };

const checkOut = (id: number, name: string, over: object = {}) => ({
  id,
  attendeeId: 7,
  checkOut: "2026-05-01T15:00:00Z",
  checkIn: "2026-05-01T17:00:00Z",
  copyId: id,
  submitted: false,
  copy: {
    id,
    game: { id, name, maxPlayers: 4, lastBGGSync: null },
    collection: { id: 1, name: "Play and Win", allowWinning: true },
  },
  attendee: {
    ...ada,
    conventionId: 5,
    convention: { id: 5, name: "Geekway", playAndWinOpen: true },
  },
  players: [],
  ...over,
});
const azul = checkOut(1, "Azul");
const brass = checkOut(2, "Brass");

const json = (body: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

// Answers by "METHOD url"; anything else fails the test.
function serve(routes: Record<string, unknown> = {}) {
  const all: Record<string, unknown> = {
    "GET /con/5": json({ id: 5, name: "Geekway" }),
    [`GET ${BASE}/checkOuts?badgeNumber=101`]: json({
      attendee: ada,
      checkOuts: [azul, brass],
    }),
    [`GET ${BASE}/play/1`]: json(azul),
    [`GET ${BASE}/play/1/previous-players`]: json([]),
    [`POST ${BASE}/play/1`]: json({ id: 1, submitted: true }, 201),
    ...routes,
  };
  fetchMock.mockImplementation(async (method: string, url: string) => {
    const res = all[`${method} ${url}`];
    if (!res) throw new Error(`unexpected ${method} ${url}`);
    return res;
  });
}

const renderKiosk = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PlayAndWinKiosk conventionId={5} />
    </SWRConfig>
  );

const badgeField = () => screen.getByLabelText("Badge Number");
const click = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name }));
const enterBadge = (badge = "101") =>
  userEvent.type(badgeField(), `${badge}{Enter}`);

describe("PlayAndWinKiosk", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    (useAuth as jest.Mock).mockReturnValue({
      data: { token: "tok", user: {} },
      status: "authenticated",
      refreshToken,
    });
    serve();
  });

  it("asks for a badge number first, ready to type", async () => {
    renderKiosk();
    expect(
      await screen.findByRole("heading", { name: "Geekway Play and Win" })
    ).toBeInTheDocument();
    expect(badgeField()).toHaveFocus();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.queryByText("Azul")).not.toBeInTheDocument();
  });

  it("enters a play from badge to submission, then another", async () => {
    renderKiosk();
    await enterBadge(" 101 ");
    expect(await screen.findByText("Azul")).toBeInTheDocument();
    expect(screen.getByText("Brass")).toBeInTheDocument();

    await click("Enter Play for Azul");
    await click("Review");
    await click("Submit Play");

    expect(await screen.findByText("Play entered!")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      `${BASE}/play/1`,
      { players: [{ attendeeId: 7, rating: null, wantToWin: true }] },
      "tok"
    );
    // Nothing leads out of the kiosk.
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await click("Enter Another Play");
    expect(screen.getByText("Brass")).toBeInTheDocument();
    expect(screen.queryByText("Azul")).not.toBeInTheDocument();
  });

  it("gets ready for the next person when done", async () => {
    serve({
      [`GET ${BASE}/checkOuts?badgeNumber=101`]: json({
        attendee: ada,
        checkOuts: [azul],
      }),
    });
    renderKiosk();
    await enterBadge();
    await click("Enter Play for Azul");
    await click("Review");
    await click("Submit Play");
    await screen.findByText("Play entered!");
    // It was their only game.
    expect(
      screen.queryByRole("button", { name: "Enter Another Play" })
    ).not.toBeInTheDocument();

    await click("I'm Done");
    expect(badgeField()).toHaveValue("");
    expect(badgeField()).toHaveFocus();
    expect(screen.queryByText(/Ada/)).not.toBeInTheDocument();
  });

  it("goes back to the games, and starts over, without keeping a draft", async () => {
    renderKiosk();
    await enterBadge();
    await click("Enter Play for Azul");
    await screen.findByText("Who Played?");
    expect(localStorage).toHaveLength(0);

    await click("Your Games");
    expect(screen.getByText("Brass")).toBeInTheDocument();
    await click("Start Over");
    expect(badgeField()).toHaveValue("");
  });

  it("says when there is nothing to enter", async () => {
    serve({
      [`GET ${BASE}/checkOuts?badgeNumber=101`]: json({
        attendee: ada,
        checkOuts: [],
      }),
    });
    renderKiosk();
    await enterBadge();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "You have no plays to enter."
    );
  });

  it("says why a badge can't be used, keeping it to correct", async () => {
    const res = json({ message: "attendee not found" }, 404);
    serve({ [`GET ${BASE}/checkOuts?badgeNumber=999`]: res });
    renderKiosk();
    await enterBadge("999");
    await waitFor(() => expect(toastBadgeLookupError).toHaveBeenCalledWith(res));
    expect(badgeField()).toHaveValue("999");
    expect(badgeField()).toHaveFocus();
  });

  it("says when the server can't be reached", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    renderKiosk();
    await enterBadge();
    await waitFor(() => expect(toastBadgeLookupNetworkError).toHaveBeenCalled());
  });

  it("doesn't offer to edit a play that was entered elsewhere meanwhile", async () => {
    serve({ [`POST ${BASE}/play/1`]: json({ message: "already submitted" }, 409) });
    renderKiosk();
    await enterBadge();
    await click("Enter Play for Azul");
    await click("Review");
    serve({
      [`POST ${BASE}/play/1`]: json({ message: "already submitted" }, 409),
      [`GET ${BASE}/play/1`]: json(
        checkOut(1, "Azul", {
          submitted: true,
          players: [{ attendeeId: 7, rating: 4, wantToWin: true, attendee: ada }],
        })
      ),
    });
    await click("Submit Play");

    expect(
      await screen.findByText("A play of Azul has already been entered.")
    ).toBeInTheDocument();
    expect(toastPlaySubmitError).toHaveBeenCalled();
    expect(screen.queryByText("Who Played?")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Enter a Play" })).toBeInTheDocument();
  });

  it("gets a new access token when the old one expired mid-entry", async () => {
    renderKiosk();
    await enterBadge();
    await click("Enter Play for Azul");
    await click("Review");

    const working = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (method, url, body, token) =>
      token === "tok" ? json({}, 401) : working(method, url)
    );
    refreshToken.mockResolvedValue("new");
    await click("Submit Play");

    expect(await screen.findByText("Play entered!")).toBeInTheDocument();
    expect(toastPlaySubmitError).not.toHaveBeenCalled();
  });
});
