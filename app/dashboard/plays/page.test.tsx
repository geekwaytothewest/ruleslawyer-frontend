import { render, screen, within } from "@testing-library/react";
import PlaysPage from "@/app/dashboard/plays/page";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";
import type {
  CheckOutsAndPlays,
  PlayConvention,
  PlayWithCheckOut,
  UserCheckOut,
} from "@/types/models";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
jest.mock("@/utilities/backendFetch", () => jest.fn());
// AutoRefresh needs the app router (useRouter), which isn't mounted here; its
// own tests cover the timer. Stub it and assert on the interval it gets.
jest.mock("@/components/ui/auto-refresh", () => ({
  __esModule: true,
  default: ({ intervalMs }: { intervalMs?: number }) => (
    <div data-testid="auto-refresh" data-interval={intervalMs} />
  ),
}));

const getSession = auth0.getSession as jest.Mock;
const fetchMock = backendFetch as jest.Mock;

const GEEKWAY_2026: PlayConvention = {
  id: 2,
  name: "Geekway 2026",
  playAndWinOpen: true,
};
const GEEKWAY_2025: PlayConvention = {
  id: 1,
  name: "Geekway 2025",
  playAndWinOpen: true,
};

function checkOut(
  id: number,
  gameName: string,
  over: Partial<UserCheckOut> = {}
): UserCheckOut {
  return {
    id,
    attendeeId: 7,
    checkOut: "2026-04-10T15:00:00Z",
    checkIn: null,
    copyId: id,
    submitted: false,
    copy: { id, gameId: id, game: { id, name: gameName, lastBGGSync: null } },
    attendee: { convention: GEEKWAY_2026 },
    ...over,
  } as unknown as UserCheckOut;
}

function play(
  id: number,
  gameName: string,
  convention = GEEKWAY_2026
): PlayWithCheckOut {
  const player = {
    id,
    checkOutId: id,
    attendeeId: 7,
    rating: null,
    wantToWin: false,
  };
  return {
    ...player,
    attendee: { convention },
    checkOut: {
      ...checkOut(id, gameName, {
        checkIn: "2026-04-10T17:00:00Z",
        submitted: true,
      }),
      players: [{ ...player, attendee: { id: 7, badgeName: "Ada" } }],
    },
  } as unknown as PlayWithCheckOut;
}

function respond(body: CheckOutsAndPlays, ok = true, status = 200) {
  fetchMock.mockResolvedValue({ ok, status, json: async () => body });
}

async function renderPage() {
  render(await PlaysPage());
}

const sectionNames = () =>
  screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

const cardsIn = (section: string) =>
  within(screen.getByRole("region", { name: section }))
    .getAllByRole("article")
    .map((a) => a.getAttribute("aria-label"));

describe("Plays page", () => {
  beforeEach(() => {
    getSession.mockReset();
    fetchMock.mockReset();
    getSession.mockResolvedValue({ user: { email: "ada+con@test.dev" } });
  });

  // As "me", not by the session's email, which can differ from the stored one.
  it("fetches the signed-in user's checkouts and plays as me", async () => {
    respond({ checkOuts: [], plays: [] });
    await renderPage();
    expect(fetchMock).toHaveBeenCalledWith("GET", "/user/me/checkOutsAndPlays");
  });

  it("shows checked-out, then checked-in-unsubmitted checkouts, then plays", async () => {
    respond({
      checkOuts: [
        checkOut(1, "Azul"),
        checkOut(2, "Catan", { checkIn: "2026-04-10T17:00:00Z" }),
        checkOut(3, "Brass"),
        checkOut(4, "Dune", { checkIn: "2026-04-10T16:00:00Z" }),
      ],
      plays: [play(10, "Ark Nova"), play(11, "Root")],
    });
    await renderPage();

    expect(sectionNames()).toEqual([
      "Checked Out",
      "Checked In, Not Yet Submitted",
      "Plays",
    ]);
    // Within each section the API's newest-first order is kept.
    expect(cardsIn("Checked Out")).toEqual([
      "Checkout of Azul",
      "Checkout of Brass",
    ]);
    expect(cardsIn("Checked In, Not Yet Submitted")).toEqual([
      "Checkout of Catan",
      "Checkout of Dune",
    ]);
    expect(cardsIn("Plays")).toEqual(["Play of Ark Nova", "Play of Root"]);
  });

  it("groups plays by convention, most recent convention first", async () => {
    respond({
      checkOuts: [],
      // Newest first, as the API sends them.
      plays: [
        play(13, "Root", GEEKWAY_2026),
        play(12, "Ark Nova", GEEKWAY_2026),
        play(11, "Brass", GEEKWAY_2025),
        play(10, "Azul", GEEKWAY_2025),
      ],
    });
    await renderPage();

    const plays = screen.getByRole("region", { name: "Plays" });
    expect(
      within(plays)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent)
    ).toEqual(["Geekway 2026", "Geekway 2025"]);
    expect(cardsIn("Geekway 2026")).toEqual(["Play of Root", "Play of Ark Nova"]);
    expect(cardsIn("Geekway 2025")).toEqual(["Play of Brass", "Play of Azul"]);
  });

  it("lists a checkout while it's out, whether or not it's submitted", async () => {
    respond({
      checkOuts: [
        // Outside Play and Win, created already submitted.
        checkOut(1, "Azul", { checkIn: null, submitted: true }),
        checkOut(2, "Catan", { checkIn: null, submitted: false }),
      ],
      plays: [],
    });
    await renderPage();

    expect(sectionNames()).toEqual(["Checked Out", "Plays"]);
    expect(cardsIn("Checked Out")).toEqual([
      "Checkout of Azul",
      "Checkout of Catan",
    ]);
  });

  it("never lists a submitted checkout once it's checked in", async () => {
    respond({
      checkOuts: [
        checkOut(1, "Azul", {
          checkIn: "2026-04-10T17:00:00Z",
          submitted: true,
        }),
      ],
      plays: [],
    });
    await renderPage();

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(sectionNames()).toEqual(["Plays"]);
  });

  it("hides empty checkout sections and says when there are no plays", async () => {
    respond({ checkOuts: [], plays: [] });
    await renderPage();

    expect(sectionNames()).toEqual(["Plays"]);
    expect(screen.getByText("No plays recorded yet.")).toBeInTheDocument();
  });

  it("refreshes its data every minute", async () => {
    respond({ checkOuts: [], plays: [] });
    await renderPage();
    expect(screen.getByTestId("auto-refresh")).toHaveAttribute(
      "data-interval",
      "60000"
    );
  });

  it("throws to the error boundary when the request fails", async () => {
    respond({ checkOuts: [], plays: [] }, false, 500);
    await expect(PlaysPage()).rejects.toThrow("HTTP 500");
  });

  it("asks a signed-out visitor to sign in without fetching", async () => {
    getSession.mockResolvedValue(null);
    await renderPage();

    expect(screen.getByText("Sign in to see your plays.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("links Play and Win checkouts, checked in or still out, to the play entry form", async () => {
    const collection = (allowWinning: boolean) => ({
      id: allowWinning ? 5 : 6,
      name: allowWinning ? "Play and Win" : "Library",
      allowWinning,
    });
    const withCollection = (c: UserCheckOut, allowWinning: boolean) =>
      ({
        ...c,
        copy: { ...c.copy, collection: collection(allowWinning) },
      }) as unknown as UserCheckOut;
    const checkedIn = { checkIn: "2026-04-10T17:00:00Z" };

    respond({
      checkOuts: [
        withCollection(checkOut(1, "Azul", checkedIn), true),
        withCollection(checkOut(2, "Catan", checkedIn), false),
        withCollection(checkOut(3, "Brass"), true),
      ],
      plays: [],
    });
    await renderPage();

    expect(screen.getAllByRole("link")).toHaveLength(2);
    for (const [name, id] of [["Azul", 1], ["Brass", 3]]) {
      const link = within(
        screen.getByRole("article", { name: `Checkout of ${name}` })
      ).getByRole("link", { name: `Enter Play for ${name}` });
      expect(link).toHaveAttribute("href", `/dashboard/play/${id}`);
    }
  });

  it("links plays the user entered, in Play and Win, to editing them", async () => {
    const pw = { id: 5, name: "Play and Win", allowWinning: true };
    const library = { id: 6, name: "Library", allowWinning: false };
    const inCollection = (p: PlayWithCheckOut, collection: typeof pw) =>
      ({
        ...p,
        checkOut: {
          ...p.checkOut,
          copy: { ...p.checkOut.copy, collection },
        },
      }) as unknown as PlayWithCheckOut;
    const azul = inCollection(play(1, "Azul"), pw);
    const catan = inCollection(play(2, "Catan"), library);
    // Someone else checked Brass out and listed the user as a player.
    const brass = inCollection(play(3, "Brass"), pw);

    const entered = { checkIn: "2026-04-10T17:00:00Z", submitted: true };
    respond({
      // The user's own checkouts: submitted and checked in, so not listed.
      checkOuts: [checkOut(1, "Azul", entered), checkOut(2, "Catan", entered)],
      plays: [azul, catan, brass],
    });
    await renderPage();

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("Edit Play for Azul");
    expect(links[0]).toHaveAttribute("href", "/dashboard/play/1");
    expect(
      screen.getByRole("article", { name: "Play of Azul" })
    ).toContainElement(links[0]);
  });

  describe("once Play and Win is closed at a convention", () => {
    const closed: PlayConvention = { ...GEEKWAY_2025, playAndWinOpen: false };
    const pw = { id: 5, name: "Play and Win", allowWinning: true };
    const checkedIn = { checkIn: "2026-04-10T17:00:00Z" };

    it("hides its checked-in checkouts still waiting on a play, but not other conventions'", async () => {
      const atClosed = (c: UserCheckOut) =>
        ({ ...c, attendee: { convention: closed } }) as UserCheckOut;
      respond({
        checkOuts: [
          checkOut(1, "Azul", checkedIn),
          atClosed(checkOut(2, "Catan", checkedIn)),
          // Still out: a loan is listed whatever Play and Win's state.
          atClosed(checkOut(3, "Brass")),
        ],
        plays: [],
      });
      await renderPage();

      expect(
        screen.getByRole("article", { name: "Checkout of Azul" })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("article", { name: "Checkout of Catan" })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("article", { name: "Checkout of Brass" })
      ).toBeInTheDocument();
    });

    it("hides the section when nothing is left in it", async () => {
      respond({
        checkOuts: [
          {
            ...checkOut(2, "Catan", checkedIn),
            attendee: { convention: closed },
          } as UserCheckOut,
        ],
        plays: [],
      });
      await renderPage();

      expect(sectionNames()).toEqual(["Plays"]);
    });

    it("stops offering to edit the plays entered there", async () => {
      const azul = {
        ...play(1, "Azul", closed),
        checkOut: {
          ...play(1, "Azul").checkOut,
          copy: { ...play(1, "Azul").checkOut.copy, collection: pw },
        },
      } as unknown as PlayWithCheckOut;
      respond({
        checkOuts: [checkOut(1, "Azul", { ...checkedIn, submitted: true })],
        plays: [azul],
      });
      await renderPage();

      expect(
        screen.getByRole("article", { name: "Play of Azul" })
      ).toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });
});
