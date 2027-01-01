import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import PlayEntryForm from "@/components/play/play-entry-form";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import {
  toastNetworkError,
  toastPlaySubmitError,
} from "@/utilities/toastFetchError";
import type {
  PlayEntryCheckOut,
  PlayerSearchAttendee,
  PlayerSearchResult,
} from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastPlaySubmitError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const useAuthMock = useAuth as jest.Mock;

const PLAY_URL = "/user/me/play/1";

// A checked-in, unsubmitted checkout of a Play and Win copy on Ada's badge.
function entry(over: Partial<PlayEntryCheckOut> = {}): PlayEntryCheckOut {
  return {
    id: 1,
    attendeeId: 7,
    checkOut: "2026-04-10T15:00:00Z",
    checkIn: "2026-04-10T17:00:00Z",
    copyId: 3,
    submitted: false,
    copy: {
      id: 3,
      gameId: 42,
      game: { id: 42, name: "Azul", maxPlayers: 4, lastBGGSync: null },
      collection: { id: 5, name: "Play and Win", allowWinning: true },
    },
    attendee: {
      id: 7,
      badgeName: "Ada",
      badgeNumber: "7",
      conventionId: 2,
      convention: { id: 2, name: "Geekway 2026", playAndWinOpen: true },
    },
    players: [],
    ...over,
  } as unknown as PlayEntryCheckOut;
}

// The same checkout once its play was entered: Ada rated it 4 and wants to
// win; Grace (#42) didn't rate it and doesn't.
function entered(over: Partial<PlayEntryCheckOut> = {}): PlayEntryCheckOut {
  return entry({
    submitted: true,
    players: [
      {
        attendeeId: 7,
        rating: 4,
        wantToWin: true,
        attendee: { id: 7, badgeName: "Ada", badgeNumber: "7" },
      },
      {
        attendeeId: 8,
        rating: null,
        wantToWin: false,
        attendee: { id: 8, badgeName: "Grace Hopper", badgeNumber: "42" },
      },
    ],
    ...over,
  });
}

function json(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

// Route the mocked fetch by method + URL. `searches` maps a search string to
// its result; `previous` answers the past-tablemates request.
function serve({
  checkOut = json(entry()) as ReturnType<typeof json>,
  searches = {} as Record<string, PlayerSearchResult>,
  previous = json([]) as ReturnType<typeof json>,
  submit = json({ id: 1, submitted: true }) as ReturnType<typeof json>,
} = {}) {
  fetchMock.mockImplementation(async (method: string, url: string) => {
    // PUT saves an edit; tests tell the two apart by the recorded method.
    if ((method === "POST" || method === "PUT") && url === PLAY_URL) {
      return submit;
    }
    if (method === "GET" && url === PLAY_URL) return checkOut;
    if (method === "GET" && url === PLAY_URL + "/previous-players") {
      return previous;
    }
    const prefix = PLAY_URL + "/attendees?search=";
    if (method === "GET" && url.startsWith(prefix)) {
      const q = decodeURIComponent(url.slice(prefix.length));
      return json(searches[q] ?? { attendees: [], tooBroad: false });
    }
    throw new Error(`unexpected ${method} ${url}`);
  });
}

function renderForm(playId = 1) {
  // A fresh cache per test so responses don't leak between them.
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PlayEntryForm playId={playId} />
    </SWRConfig>
  );
}

const playersList = () => screen.getByRole("list", { name: "Players" });
const playerRow = (name: string) =>
  within(playersList()).getByText(name).closest("li") as HTMLElement;

// `who` is the name with badge number, as the Add button reads: "Ada (#7)".
async function addPlayer(search: string, who: string) {
  await userEvent.type(screen.getByLabelText("Add a player"), search);
  await userEvent.click(
    await screen.findByRole("button", { name: `Add ${who}` })
  );
}

describe("PlayEntryForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    useAuthMock.mockReturnValue({
      data: { token: "tok", user: { email: "ada@test.dev" } },
      status: "authenticated",
    });
  });

  it("loads the user's checkout and starts with them at the table", async () => {
    serve();
    renderForm();

    expect(
      await screen.findByRole("article", { name: "Checkout of Azul" })
    ).toBeInTheDocument();
    expect(screen.getByText("Geekway 2026")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("GET", PLAY_URL, null, "tok");
    expect(within(playersList()).getByText("Ada (you)")).toBeInTheDocument();
    expect(within(playerRow("Ada (you)")).getByText("#7")).toBeInTheDocument();
    // Max players + 1.
    expect(screen.getByText(/1 of 5 players/)).toBeInTheDocument();
    expect(
      within(playerRow("Ada (you)")).getByRole("checkbox", {
        name: "Want to Win",
      })
    ).toBeChecked();
  });

  it("asks the user to sign in when signed out", () => {
    useAuthMock.mockReturnValue({ data: {}, status: "unauthenticated" });
    renderForm();

    expect(screen.getByText("Sign in to enter your plays.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a checkout that isn't on the user's badges", async () => {
    serve({ checkOut: json({ message: "checkout not found" }, 404) });
    renderForm();

    expect(
      await screen.findByText(/couldn't find that checkout/)
    ).toBeInTheDocument();
  });

  it("treats a non-numeric id as not found without fetching", () => {
    serve();
    renderForm(NaN);

    expect(screen.getByText(/couldn't find that checkout/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows an error when the checkout fails to load", async () => {
    serve({ checkOut: json({}, 500) });
    renderForm();

    expect(
      await screen.findByText(/Something went wrong loading this play/)
    ).toBeInTheDocument();
  });

  it.each([
    [
      // Made outside Play and Win, so created submitted with no players, even
      // though its collection has joined Play and Win since.
      "submitted with no play",
      { submitted: true },
      /isn't part of Play and Win/,
    ],
    [
      // Created already submitted, as checkouts outside Play and Win are.
      "not Play and Win",
      {
        submitted: true,
        copy: {
          ...entry().copy!,
          collection: { ...entry().copy!.collection, allowWinning: false },
        },
      },
      /isn't part of Play and Win/,
    ],
    [
      "Play and Win closed",
      {
        attendee: {
          ...entry().attendee,
          convention: { ...entry().attendee.convention, playAndWinOpen: false },
        },
      },
      /Play and Win is closed for Geekway 2026/,
    ],
    [
      // Editing is cut off too.
      "Play and Win closed, already entered",
      {
        ...entered(),
        attendee: {
          ...entry().attendee,
          convention: { ...entry().attendee.convention, playAndWinOpen: false },
        },
      },
      /Play and Win is closed for Geekway 2026/,
    ],
  ])(
    "explains why no play can be entered (%s)",
    async (_label, over, message) => {
      serve({ checkOut: json(entry(over as Partial<PlayEntryCheckOut>)) });
      renderForm();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByLabelText("Add a player")).not.toBeInTheDocument();
    }
  );

  it("searches the checkout's convention and adds a player", async () => {
    serve({
      searches: {
        gra: {
          attendees: [
            { id: 7, badgeName: "Ada", badgeNumber: "7" },
            { id: 8, badgeName: "Grace Hopper", badgeNumber: "42" },
          ],
          tooBroad: false,
        },
      },
    });
    renderForm();
    await screen.findByLabelText("Add a player");

    await addPlayer("gra", "Grace Hopper (#42)");

    expect(fetchMock).toHaveBeenCalledWith(
      "GET",
      PLAY_URL + "/attendees?search=gra",
      null,
      "tok"
    );
    expect(within(playersList()).getByText("Grace Hopper")).toBeInTheDocument();
    expect(within(playerRow("Grace Hopper")).getByText("#42")).toBeInTheDocument();
    // Already-listed players aren't offered again, and the search resets.
    expect(
      screen.queryByRole("button", { name: "Add Ada (#7)" })
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Add a player")).toHaveValue("");
    expect(screen.getByText(/2 of 5 players/)).toBeInTheDocument();
  });

  it("tells apart people who share a name by badge number", async () => {
    serve({
      searches: {
        sam: {
          attendees: [
            { id: 8, badgeName: "Sam Lee", badgeNumber: "12" },
            { id: 9, badgeName: "Sam Lee", badgeNumber: "345" },
          ],
          tooBroad: false,
        },
      },
    });
    renderForm();
    await screen.findByLabelText("Add a player");

    await addPlayer("sam", "Sam Lee (#345)");

    const rows = within(playersList()).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText("#345")).toBeInTheDocument();
    // The other Sam Lee is still offered, by number, once searched again.
    await userEvent.type(screen.getByLabelText("Add a player"), "sam");
    expect(
      await screen.findByRole("button", { name: "Add Sam Lee (#12)" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add Sam Lee (#345)" })
    ).not.toBeInTheDocument();
  });

  describe("people played with before", () => {
    const grace: PlayerSearchAttendee = {
      id: 8,
      badgeName: "Grace Hopper",
      badgeNumber: "42",
    };
    const alan: PlayerSearchAttendee = {
      id: 9,
      badgeName: "Alan Turing",
      badgeNumber: "12",
    };
    const bubbles = () =>
      screen.getByRole("list", { name: "Played with before" });

    it("offers them as bubbles, in the order given, and adds one with a tap", async () => {
      serve({ previous: json([grace, alan]) });
      renderForm();

      const list = await screen.findByRole("list", {
        name: "Played with before",
      });
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        PLAY_URL + "/previous-players",
        null,
        "tok"
      );
      expect(
        within(list)
          .getAllByRole("button")
          .map((b) => b.getAttribute("aria-label"))
      ).toEqual(["Add Grace Hopper (#42)", "Add Alan Turing (#12)"]);

      await userEvent.click(
        within(list).getByRole("button", { name: "Add Grace Hopper (#42)" })
      );

      expect(within(playersList()).getByText("Grace Hopper")).toBeInTheDocument();
      expect(screen.getByText(/2 of 5 players/)).toBeInTheDocument();
      // Someone already at the table isn't offered again.
      expect(
        within(bubbles()).queryByRole("button", {
          name: "Add Grace Hopper (#42)",
        })
      ).not.toBeInTheDocument();
      expect(
        within(bubbles()).getByRole("button", { name: "Add Alan Turing (#12)" })
      ).toBeInTheDocument();
    });

    it("offers a removed player again", async () => {
      serve({ previous: json([grace]) });
      renderForm();
      await userEvent.click(
        await screen.findByRole("button", { name: "Add Grace Hopper (#42)" })
      );
      expect(
        screen.queryByRole("list", { name: "Played with before" })
      ).not.toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "Remove Grace Hopper (#42)" })
      );

      expect(
        within(bubbles()).getByRole("button", {
          name: "Add Grace Hopper (#42)",
        })
      ).toBeInTheDocument();
    });

    it.each([
      ["there's no one", json([])],
      ["the request fails", json({}, 500)],
    ])("shows nothing when %s, leaving the search", async (_label, res) => {
      serve({ previous: res });
      renderForm();
      await screen.findByLabelText("Add a player");
      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "GET",
          PLAY_URL + "/previous-players",
          null,
          "tok"
        )
      );

      expect(screen.queryByText("Played with before")).not.toBeInTheDocument();
    });

    it("stops offering them once the game's player limit is reached", async () => {
      const game = { ...entry().copy!.game, maxPlayers: 1 };
      serve({
        checkOut: json(entry({ copy: { ...entry().copy!, game } })),
        previous: json([grace, alan]),
      });
      renderForm();

      await userEvent.click(
        await screen.findByRole("button", { name: "Add Grace Hopper (#42)" })
      );

      expect(
        screen.queryByRole("button", { name: "Add Alan Turing (#12)" })
      ).not.toBeInTheDocument();
      expect(screen.getByText(/most players this game allows/)).toBeInTheDocument();
    });
  });

  it("doesn't search short name fragments, but does search badge numbers", async () => {
    serve({
      searches: {
        "42": {
          attendees: [{ id: 9, badgeName: "Margaret", badgeNumber: "42" }],
          tooBroad: false,
        },
      },
    });
    renderForm();
    const input = await screen.findByLabelText("Add a player");

    await userEvent.type(input, "gr");
    expect(
      await screen.findByText(/Type at least 3 letters/)
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(
      "GET",
      expect.stringContaining("/attendees"),
      null,
      "tok"
    );

    await userEvent.clear(input);
    await userEvent.type(input, "42");
    expect(
      await screen.findByRole("button", { name: "Add Margaret (#42)" })
    ).toBeInTheDocument();
  });

  it("asks for a narrower search when it matches too many people", async () => {
    serve({ searches: { sam: { attendees: [], tooBroad: true } } });
    renderForm();

    await userEvent.type(await screen.findByLabelText("Add a player"), "sam");

    expect(await screen.findByText(/Too many matches/)).toBeInTheDocument();
  });

  it("says when no one matches", async () => {
    serve();
    renderForm();

    await userEvent.type(await screen.findByLabelText("Add a player"), "zzz");

    expect(await screen.findByText(/No one found/)).toBeInTheDocument();
  });

  it("stops offering the search once the game's player limit is reached", async () => {
    const game = { ...entry().copy!.game, maxPlayers: 1 };
    serve({
      checkOut: json(entry({ copy: { ...entry().copy!, game } })),
      searches: {
        gra: {
          attendees: [{ id: 8, badgeName: "Grace", badgeNumber: "42" }],
          tooBroad: false,
        },
      },
    });
    renderForm();
    await screen.findByLabelText("Add a player");

    await addPlayer("gra", "Grace (#42)");

    expect(screen.queryByLabelText("Add a player")).not.toBeInTheDocument();
    expect(screen.getByText(/most players this game allows/)).toBeInTheDocument();
  });

  it("can remove every player, but then can't review", async () => {
    serve();
    renderForm();

    await userEvent.click(
      await screen.findByRole("button", { name: "Remove Ada (#7)" })
    );

    expect(screen.queryByRole("list", { name: "Players" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review" })).toBeDisabled();
  });

  it("rates (and clears a rating) with the stars", async () => {
    serve();
    renderForm();
    await screen.findByLabelText("Add a player");
    const stars = within(
      screen.getByRole("group", { name: "Rating for Ada (#7) (optional)" })
    );

    await userEvent.click(stars.getByRole("button", { name: "4 stars" }));
    expect(stars.getByRole("button", { name: "4 stars" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await userEvent.click(stars.getByRole("button", { name: "4 stars" }));
    expect(stars.getByRole("button", { name: "4 stars" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("reviews and submits the play, then confirms it", async () => {
    serve({
      searches: {
        gra: {
          attendees: [{ id: 8, badgeName: "Grace", badgeNumber: "42" }],
          tooBroad: false,
        },
      },
    });
    renderForm();
    await screen.findByLabelText("Add a player");
    await addPlayer("gra", "Grace (#42)");

    // Ada rates it 5; Grace doesn't want to win it.
    await userEvent.click(
      within(
        screen.getByRole("group", { name: "Rating for Ada (#7) (optional)" })
      ).getByRole("button", { name: "5 stars" })
    );
    await userEvent.click(
      within(playerRow("Grace")).getByRole("checkbox", { name: "Want to Win" })
    );

    await userEvent.click(screen.getByRole("button", { name: "Review" }));

    expect(
      screen.getByRole("heading", { name: "Review Your Play" })
    ).toBeInTheDocument();
    expect(within(playerRow("Ada (you)")).getByText("Rating: 5★")).toBeInTheDocument();
    expect(
      within(playerRow("Grace")).getByText("Not entered to win")
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));

    expect(
      await screen.findByRole("heading", { name: "Play entered!" })
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      PLAY_URL,
      {
        players: [
          { attendeeId: 7, rating: 5, wantToWin: true },
          { attendeeId: 8, rating: null, wantToWin: false },
        ],
      },
      "tok"
    );
    expect(screen.getByRole("link", { name: "Back to Your Plays" })).toHaveAttribute(
      "href",
      "/dashboard/plays"
    );
  });

  it("can be filled out while the game is still out, but not submitted", async () => {
    serve({
      checkOut: json(entry({ checkIn: null })),
      previous: json([{ id: 9, badgeName: "Alan", badgeNumber: "12" }]),
      searches: {
        gra: {
          attendees: [{ id: 8, badgeName: "Grace", badgeNumber: "42" }],
          tooBroad: false,
        },
      },
    });
    renderForm();

    await userEvent.click(await screen.findByRole("button", { name: "5 stars" }));
    await addPlayer("gra", "Grace (#42)");
    // Someone they've played with before.
    await userEvent.click(
      await screen.findByRole("button", { name: "Add Alan (#12)" })
    );

    await userEvent.click(screen.getByRole("button", { name: "Review" }));

    expect(screen.getByText("Rating: 5★")).toBeInTheDocument();
    expect(playerRow("Grace")).toBeInTheDocument();
    expect(playerRow("Alan")).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Submit Play" });
    expect(submit).toBeDisabled();
    expect(submit).toHaveAccessibleDescription(
      "You must check in Azul before submitting your play."
    );
  });

  it("unlocks submitting once the game is checked in, keeping what was filled in", async () => {
    jest.useFakeTimers();
    try {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      serve({ checkOut: json(entry({ checkIn: null })) });
      renderForm();
      await user.click(await screen.findByRole("button", { name: "5 stars" }));
      await user.click(screen.getByRole("button", { name: "Review" }));

      // A failed poll doesn't lose the form.
      serve({ checkOut: json({}, 500) });
      await act(() => jest.advanceTimersByTimeAsync(30_000));
      expect(screen.getByRole("button", { name: "Submit Play" })).toBeDisabled();

      serve();
      await act(() => jest.advanceTimersByTimeAsync(30_000));
      expect(screen.getByRole("button", { name: "Submit Play" })).toBeEnabled();
      expect(screen.queryByText(/You must check in/)).not.toBeInTheDocument();
      expect(screen.getByText("Rating: 5★")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  describe("draft", () => {
    const DRAFT_KEY = "play-draft:1";
    const grace = {
      attendeeId: 8,
      badgeName: "Grace",
      badgeNumber: "42",
      rating: 3,
      wantToWin: false,
    };

    it("keeps progress when the page is left and reopened", async () => {
      serve({
        previous: json([{ id: 8, badgeName: "Grace", badgeNumber: "42" }]),
      });
      const { unmount } = renderForm();
      await userEvent.click(
        await screen.findByRole("button", { name: "Add Grace (#42)" })
      );
      await userEvent.click(
        within(playerRow("Grace")).getByRole("button", { name: "3 stars" })
      );
      await userEvent.click(
        within(playerRow("Grace")).getByRole("checkbox", { name: "Want to Win" })
      );
      unmount();

      renderForm();
      await screen.findByRole("list", { name: "Players" });
      const row = within(playerRow("Grace"));
      expect(row.getByRole("button", { name: "3 stars" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      expect(row.getByRole("checkbox", { name: "Want to Win" })).not.toBeChecked();
      expect(playerRow("Ada (you)")).toBeInTheDocument();
    });

    it("is kept after a rejected submission and dropped after a successful one", async () => {
      serve({ submit: json({ message: "nope" }, 400) });
      renderForm();
      await userEvent.click(await screen.findByRole("button", { name: "Review" }));
      await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));
      await waitFor(() => expect(toastPlaySubmitError).toHaveBeenCalled());
      expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();

      serve();
      await userEvent.click(
        await screen.findByRole("button", { name: "Submit Play" })
      );
      await screen.findByRole("heading", { name: "Play entered!" });
      expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    });

    it("is ignored and dropped once the play was entered elsewhere", async () => {
      localStorage.setItem(DRAFT_KEY, JSON.stringify([grace]));
      serve({ checkOut: json(entered()) });
      renderForm();

      await screen.findByRole("heading", { name: "Edit Your Play" });
      expect(within(playersList()).getByText("Grace Hopper")).toBeInTheDocument();
      expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    });

    it("isn't used for a different checkout", async () => {
      localStorage.setItem("play-draft:2", JSON.stringify([grace]));
      serve();
      renderForm();

      await screen.findByRole("list", { name: "Players" });
      expect(within(playersList()).getAllByRole("listitem")).toHaveLength(1);
      expect(playerRow("Ada (you)")).toBeInTheDocument();
    });

    it.each(["not json", "{}", '[{"attendeeId":8}]'])(
      "starts over when it can't be read (%s)",
      async (stored) => {
        localStorage.setItem(DRAFT_KEY, stored);
        serve();
        renderForm();

        await screen.findByRole("list", { name: "Players" });
        expect(playerRow("Ada (you)")).toBeInTheDocument();
      }
    );

    it("doesn't break the form when storage is blocked", async () => {
      const blocked = () => {
        throw new Error("blocked");
      };
      const spies = (["getItem", "setItem", "removeItem"] as const).map((m) =>
        jest.spyOn(Storage.prototype, m).mockImplementation(blocked)
      );
      try {
        serve();
        renderForm();
        await userEvent.click(
          await screen.findByRole("button", { name: "Review" })
        );
        await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));
        expect(
          await screen.findByRole("heading", { name: "Play entered!" })
        ).toBeInTheDocument();
      } finally {
        spies.forEach((s) => s.mockRestore());
      }
    });
  });

  it("can go back from the review to fix something", async () => {
    serve();
    renderForm();
    await screen.findByLabelText("Add a player");

    await userEvent.click(screen.getByRole("button", { name: "Review" }));
    await userEvent.click(screen.getByRole("button", { name: "Fix Something" }));

    expect(screen.getByLabelText("Add a player")).toBeInTheDocument();
  });

  it("switches to editing when the play was already entered elsewhere", async () => {
    const submittedRes = json({ message: "already submitted" }, 409);
    serve({ submit: submittedRes });
    renderForm();
    await screen.findByLabelText("Add a player");
    await userEvent.click(screen.getByRole("button", { name: "Review" }));

    // The reload finds it entered.
    serve({ checkOut: json(entered()), submit: submittedRes });
    await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));

    expect(toastPlaySubmitError).toHaveBeenCalledWith(submittedRes, {
      editing: false,
    });
    expect(
      await screen.findByRole("heading", { name: "Edit Your Play" })
    ).toBeInTheDocument();
    // What was saved, not what this page had.
    expect(within(playersList()).getByText("Grace Hopper")).toBeInTheDocument();
  });

  it("keeps saying the play was entered after it reloads as entered", async () => {
    serve();
    renderForm();
    await screen.findByLabelText("Add a player");
    await userEvent.click(screen.getByRole("button", { name: "Review" }));

    serve({ checkOut: json(entered()) });
    await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));

    expect(
      await screen.findByRole("heading", { name: "Play entered!" })
    ).toBeInTheDocument();
    // The reload happened, and didn't change the message.
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([method, url]) => method === "GET" && url === PLAY_URL
        )
      ).toHaveLength(2)
    );
    expect(screen.getByRole("heading", { name: "Play entered!" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Enter a Play" })).toBeInTheDocument();
  });

  describe("editing a play already entered", () => {
    it("starts from what was entered", async () => {
      serve({ checkOut: json(entered()) });
      renderForm();

      expect(
        await screen.findByRole("heading", { name: "Edit Your Play" })
      ).toBeInTheDocument();
      const rows = within(playersList()).getAllByRole("listitem");
      expect(rows).toHaveLength(2);
      expect(
        within(playerRow("Ada (you)")).getByRole("checkbox", {
          name: "Want to Win",
        })
      ).toBeChecked();
      expect(
        within(
          screen.getByRole("group", { name: "Rating for Ada (#7) (optional)" })
        ).getByRole("button", { name: "4 stars" })
      ).toHaveAttribute("aria-pressed", "true");
      expect(
        within(playerRow("Grace Hopper")).getByRole("checkbox", {
          name: "Want to Win",
        })
      ).not.toBeChecked();
      expect(screen.getByText(/2 of 5 players/)).toBeInTheDocument();
    });

    it("saves the changed players with PUT, then confirms it", async () => {
      serve({ checkOut: json(entered()) });
      renderForm();
      await screen.findByRole("heading", { name: "Edit Your Play" });

      // Grace wasn't there after all; Ada now wants a 5.
      await userEvent.click(
        screen.getByRole("button", { name: "Remove Grace Hopper (#42)" })
      );
      await userEvent.click(
        within(
          screen.getByRole("group", { name: "Rating for Ada (#7) (optional)" })
        ).getByRole("button", { name: "5 stars" })
      );
      await userEvent.click(screen.getByRole("button", { name: "Review" }));
      expect(screen.getByText(/save your changes!/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Save Changes" }));

      expect(
        await screen.findByRole("heading", { name: "Play updated!" })
      ).toBeInTheDocument();
      expect(screen.getByText(/Your changes to your play of/)).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledWith(
        "PUT",
        PLAY_URL,
        { players: [{ attendeeId: 7, rating: 5, wantToWin: true }] },
        "tok"
      );
      expect(fetchMock).not.toHaveBeenCalledWith(
        "POST",
        expect.anything(),
        expect.anything(),
        expect.anything()
      );
    });

    it("toasts a rejected edit as a failed save", async () => {
      const badRes = json({ message: "too many players" }, 400);
      serve({ checkOut: json(entered()), submit: badRes });
      renderForm();
      await screen.findByRole("heading", { name: "Edit Your Play" });
      await userEvent.click(screen.getByRole("button", { name: "Review" }));

      await userEvent.click(screen.getByRole("button", { name: "Save Changes" }));

      await waitFor(() =>
        expect(toastPlaySubmitError).toHaveBeenCalledWith(badRes, {
          editing: true,
        })
      );
      expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled();
    });
  });

  it("re-enables submitting after a rejected submission", async () => {
    const badRes = json({ message: "player not in convention" }, 400);
    serve({ submit: badRes });
    renderForm();
    await screen.findByLabelText("Add a player");
    await userEvent.click(screen.getByRole("button", { name: "Review" }));

    await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));

    await waitFor(() =>
      expect(toastPlaySubmitError).toHaveBeenCalledWith(badRes, {
        editing: false,
      })
    );
    expect(screen.getByRole("button", { name: "Submit Play" })).toBeEnabled();
  });

  it("toasts a network failure and re-enables submitting", async () => {
    serve();
    renderForm();
    await screen.findByLabelText("Add a player");
    await userEvent.click(screen.getByRole("button", { name: "Review" }));
    fetchMock.mockRejectedValueOnce(new Error("offline"));

    await userEvent.click(screen.getByRole("button", { name: "Submit Play" }));

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Submit Play" })).toBeEnabled();
  });

  it("says when everyone who matches is already at the table", async () => {
    serve({
      searches: {
        ada: { attendees: [{ id: 7, badgeName: "Ada", badgeNumber: "7" }], tooBroad: false },
      },
    });
    renderForm();
    await userEvent.type(await screen.findByLabelText("Add a player"), "ada");
    expect(
      await screen.findByText("Everyone who matches is already listed.")
    ).toBeInTheDocument();
  });

  it("says when a search fails", async () => {
    serve();
    const respond = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (method: string, url: string) =>
      url.includes("/attendees?") ? json({}, 500) : respond(method, url)
    );
    renderForm();
    await userEvent.type(await screen.findByLabelText("Add a player"), "grace");
    expect(
      await screen.findByText("Something went wrong searching. Please try again.")
    ).toBeInTheDocument();
  });
});
