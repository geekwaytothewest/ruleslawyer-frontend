import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DrawModal from "@/components/collection/draw-modal";
import frontendFetch from "@/utilities/frontendFetch";
import { toastDrawError, toastNetworkError } from "@/utilities/toastFetchError";
import { downloadWinnersCsv, printWinnerLabels } from "@/utilities/drawExports";
import { useDisclosure } from "@/utilities/useDisclosure";
import type { Collection, Draw, DrawSummary } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError");
jest.mock("@/utilities/drawExports");

const fetchMock = frontendFetch as jest.Mock;

const collection = { id: 3, name: "Play and Win", archived: false } as Collection;
const summary: DrawSummary = {
  playAndWinOpen: false,
  copies: 3,
  plays: 40,
  eligiblePlayers: 25,
  games: [
    { gameId: 1, name: "Azul", copies: 1, plays: 39, eligiblePlayers: 24, tooFewPlayers: false },
    { gameId: 2, name: "Root", copies: 2, plays: 1, eligiblePlayers: 1, tooFewPlayers: true },
  ],
  uncertifiedDoorPrizes: [],
};
const draw = (over: Partial<Draw> = {}): Draw => ({
  id: 10,
  drawnAt: "2026-05-01T12:00:00Z",
  drawnBy: { id: 1, name: "Sam" },
  type: "PLAY_AND_WIN",
  geekGuidesOnly: false,
  onePerConvention: false,
  minDuration: null,
  maxDuration: null,
  certifiedAt: null,
  voidedAt: null,
  voidReason: null,
  wins: [
    {
      id: 1,
      copy: { id: 1, barcodeLabel: "A1", game: { id: 1, name: "Azul" } },
      attendee: { id: 1, badgeName: "Ada", badgeLastName: "Lovelace", badgeNumber: "101" },
    },
  ],
  ...over,
});

const base = "/draw/con/5/collection/3";

function setup(
  opts: {
    // The draw list, before and after the first POST.
    draws?: [Draw[], Draw[]?];
    summary?: Partial<DrawSummary>;
    postOk?: boolean;
    conventionIds?: number[];
    canCertify?: boolean;
    archived?: boolean;
    prizeType?: Collection["prizeType"];
  } = {}
) {
  let draws = opts.draws?.[0] ?? [];
  fetchMock.mockImplementation(async (method: string, url: string) => {
    if (method === "POST") {
      draws = opts.draws?.[1] ?? draws;
      return { ok: opts.postOk ?? true, status: 409 };
    }
    const body = url.includes("/summary")
      ? {
          ...summary,
          ...opts.summary,
          // Limits leave fewer plays.
          ...(url.includes("Duration") ? { plays: 12 } : {}),
          ...(url.includes("DOOR_PRIZES") ? { plays: 0, games: [] } : {}),
          ...(url.includes("geekGuidesOnly=true") ? { eligiblePlayers: 2 } : {}),
        }
      : url.startsWith("/con/")
        ? { name: `Geekway ${url.slice(5)}` }
        : draws;
    return { ok: true, json: async () => body };
  });
  renderModal(opts);
}

function renderModal(
  opts: { archived?: boolean; prizeType?: Collection["prizeType"]; conventionIds?: number[]; canCertify?: boolean } = {}
) {
  const disclosure = {
    isOpen: true,
    onClose: jest.fn(),
  } as unknown as ReturnType<typeof useDisclosure>;
  render(
    <DrawModal
      collection={{ ...collection, archived: opts.archived ?? false, prizeType: opts.prizeType ?? null }}
      conventionIds={opts.conventionIds ?? [5]}
      canCertify={opts.canCertify ?? true}
      disclosure={disclosure}
    />
  );
}

const button = (name: string) => screen.queryByRole("button", { name });
const posts = () => fetchMock.mock.calls.filter(([method]) => method === "POST");

describe("DrawModal", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    (toastDrawError as jest.Mock).mockReset();
    (toastNetworkError as jest.Mock).mockReset();
    jest.spyOn(window, "confirm").mockReturnValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it("is titled with the collection being drawn", async () => {
    setup();
    expect(
      await screen.findByRole("heading", { name: "Draw Prizes - Play and Win" })
    ).toBeInTheDocument();
    await screen.findByText(/40 plays/);
  });

  it("draws only the collection's prize type when it has one", async () => {
    setup({ prizeType: "DOOR_PRIZES" });
    expect(
      await screen.findByText("3 copies and 25 eligible checked-in badges.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Drawing type/ })).toBeDisabled();

    await userEvent.click(button("Run Draw")!);
    expect(posts()[0][2]).toMatchObject({ type: "DOOR_PRIZES" });
  });

  it("won't certify a draw of another type than the collection's", async () => {
    setup({ prizeType: "DOOR_PRIZES", draws: [[draw()]] });
    expect(await screen.findByText(/can't be certified/)).toBeInTheDocument();
    expect(button("Certify")).toBeDisabled();
  });

  it("shows what a draw will work with, then runs it", async () => {
    setup({ draws: [[], [draw()]] });

    expect(
      await screen.findByText("3 copies, 40 plays and 25 eligible players.")
    ).toBeInTheDocument();
    expect(screen.getByText("Root: 2 copies, 1 players")).toBeInTheDocument();
    expect(screen.queryByText(/^Azul:/)).not.toBeInTheDocument();

    await userEvent.click(button("Run Draw")!);

    expect(await screen.findByRole("button", { name: "Print Labels" })).toBeInTheDocument();
    expect(screen.getByText(/^Provisional/)).toBeInTheDocument();
    expect(screen.getByText("1 won, 2 without a winner.")).toBeInTheDocument();
    expect(posts()).toEqual([
      ["POST", base, { type: "PLAY_AND_WIN" }, "tok"],
    ]);
  });

  it.each([
    ["provisional", null, "Play and Win winners (provisional).csv"],
    ["certified", "2026-05-01T13:00:00Z", "Play and Win winners.csv"],
  ])("exports a %s draw's winners instead of listing them", async (_, certifiedAt, fileName) => {
    const current = draw({ certifiedAt });
    setup({ draws: [[current]] });

    await userEvent.click(await screen.findByRole("button", { name: "Print Labels" }));
    await userEvent.click(button("Download CSV")!);

    expect(printWinnerLabels).toHaveBeenCalledWith(current.wins);
    expect(downloadWinnersCsv).toHaveBeenCalledWith(current.wins, fileName);
    expect(screen.queryByText(/Ada/)).not.toBeInTheDocument();
  });

  it("offers no exports before a draw", async () => {
    setup();
    await screen.findByText(/40 plays/);
    expect(button("Download CSV")).not.toBeInTheDocument();
    expect(button("Print Labels")).not.toBeInTheDocument();
  });

  it("needs a reason to redraw", async () => {
    setup({ draws: [[draw()]] });
    await screen.findByRole("button", { name: "Print Labels" });
    expect(button("Redraw")).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Reason for redrawing"), " wrong list ");
    await userEvent.click(button("Redraw")!);

    await waitFor(() =>
      expect(posts()).toEqual([
        ["POST", `${base}/redraw`, { drawId: 10, reason: "wrong list", type: "PLAY_AND_WIN" }, "tok"],
      ])
    );
  });

  it("certifies once confirmed, and then offers nothing more", async () => {
    const certified = draw({ certifiedAt: "2026-05-01T13:00:00Z" });
    setup({ draws: [[draw()], [certified]], summary: { copies: 3 } });

    await screen.findByRole("button", { name: "Print Labels" });
    await userEvent.click(button("Certify")!);

    expect(await screen.findByText(/^Certified/)).toBeInTheDocument();
    expect(posts()).toEqual([["POST", `${base}/certify`, { drawId: 10 }, "tok"]]);
    for (const name of ["Run Draw", "Redraw", "Certify"]) {
      expect(button(name)).not.toBeInTheDocument();
    }
  });

  it("doesn't certify when not confirmed", async () => {
    (window.confirm as jest.Mock).mockReturnValue(false);
    setup({ draws: [[draw()]] });
    await screen.findByRole("button", { name: "Print Labels" });
    await userEvent.click(button("Certify")!);
    expect(posts()).toEqual([]);
  });

  it("doesn't offer convention admins certification", async () => {
    setup({ draws: [[draw()]], canCertify: false });
    await screen.findByRole("button", { name: "Print Labels" });
    expect(button("Redraw")).toBeInTheDocument();
    expect(button("Certify")).not.toBeInTheDocument();
  });

  it("lists replaced draws with their reasons", async () => {
    setup({
      draws: [
        [draw(), draw({ id: 9, voidedAt: "2026-05-01T11:00:00Z", voidReason: "staff entered" })],
      ],
    });
    expect(await screen.findByText(/by Sam: staff entered/)).toBeInTheDocument();
  });

  it.each([
    ["entries are open", { summary: { playAndWinOpen: true } }, /still open/],
    ["the collection is archived", { archived: true }, /archived/],
  ])("doesn't draw while %s", async (_, opts, message) => {
    setup(opts);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(button("Run Draw")).toBeDisabled();
  });

  it("reports a rejection and shows the current state", async () => {
    setup({ draws: [[], [draw()]], postOk: false });
    await screen.findByText(/40 plays/);
    await userEvent.click(button("Run Draw")!);

    expect(await screen.findByRole("button", { name: "Print Labels" })).toBeInTheDocument();
    expect(toastDrawError).toHaveBeenCalledWith("Unable to draw", expect.anything());
  });

  describe("duration limits", () => {
    const shortest = () => screen.findByLabelText("Shortest play (minutes)");
    const longest = () => screen.findByLabelText("Longest play (minutes)");

    it("recounts plays for the limits and draws with them", async () => {
      setup();
      const input = await shortest();
      await userEvent.type(input, "20");
      await userEvent.type(await longest(), "240.5");

      // Not until the counts shown are for these limits.
      expect(button("Run Draw")).toBeDisabled();
      expect(await screen.findByText(/12 plays/)).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        `${base}/summary?type=PLAY_AND_WIN&minDuration=20&maxDuration=240.5`,
        null,
        "tok"
      );
      // Reloading the counts didn't replace the field being typed in.
      expect(input).toBeInTheDocument();

      await waitFor(() => expect(button("Run Draw")).toBeEnabled());
      await userEvent.click(button("Run Draw")!);
      expect(posts()).toEqual([
        [
          "POST",
          base,
          { type: "PLAY_AND_WIN", minDuration: 20, maxDuration: 240.5 },
          "tok",
        ],
      ]);
    });

    it.each([
      ["abc", "", /number of minutes/],
      ["-5", "", /number of minutes/],
      ["60", "30", /can't be longer/],
    ])("rejects %j to %j", async (min, max, message) => {
      setup();
      await userEvent.type(await shortest(), min);
      if (max) await userEvent.type(await longest(), max);

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(button("Run Draw")).toBeDisabled();
    });

    it("shows a draw's limits and keeps them for a redraw", async () => {
      setup({ draws: [[draw({ minDuration: 0, maxDuration: 90 })]] });
      expect(
        await screen.findByText("Only plays of 0 to 90 minutes counted.")
      ).toBeInTheDocument();
      expect(await shortest()).toHaveValue("0");
      expect(await longest()).toHaveValue("90");

      await userEvent.clear(await shortest());
      await userEvent.type(screen.getByLabelText("Reason for redrawing"), "no minimum");
      await waitFor(() => expect(button("Redraw")).toBeEnabled());
      await userEvent.click(button("Redraw")!);

      expect(posts()).toEqual([
        [
          "POST",
          `${base}/redraw`,
          { drawId: 10, reason: "no minimum", type: "PLAY_AND_WIN", maxDuration: 90 },
          "tok",
        ],
      ]);
    });

    it("can't be changed once certified", async () => {
      setup({ draws: [[draw({ certifiedAt: "2026-05-01T13:00:00Z", minDuration: 15 })]] });
      expect(
        await screen.findByText("Only plays of at least 15 minutes counted.")
      ).toBeInTheDocument();
      expect(screen.queryByLabelText("Shortest play (minutes)")).not.toBeInTheDocument();
    });
  });

  describe("door prizes", () => {
    const choose = async (field: RegExp, option: string) => {
      await userEvent.click(await screen.findByRole("button", { name: field }));
      await userEvent.click(await screen.findByRole("option", { name: option }));
    };

    it("draws from all attendees, even while Play and Win is open", async () => {
      setup({ summary: { playAndWinOpen: true } });
      expect(await screen.findByRole("alert")).toHaveTextContent(/still open/);

      await choose(/Drawing type/, "Door Prizes");

      expect(
        await screen.findByText("3 copies and 25 eligible checked-in badges.")
      ).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Shortest play (minutes)")).not.toBeInTheDocument();
      await waitFor(() => expect(button("Run Draw")).toBeEnabled());
      await userEvent.click(button("Run Draw")!);
      expect(posts()).toEqual([
        ["POST", base, { type: "DOOR_PRIZES", geekGuidesOnly: false, onePerConvention: false }, "tok"],
      ]);
    });

    it("can be limited to geek guides", async () => {
      setup();
      // Left over from Play and Win; mustn't be sent or block the draw.
      await userEvent.type(await screen.findByLabelText("Shortest play (minutes)"), "abc");
      await choose(/Drawing type/, "Door Prizes");
      await choose(/Who can win/, "Geek guides only");

      expect(await screen.findByText(/fewer eligible checked-in badges than copies/)).toBeInTheDocument();
      await waitFor(() => expect(button("Run Draw")).toBeEnabled());
      await userEvent.click(button("Run Draw")!);
      expect(posts()).toEqual([
        ["POST", base, { type: "DOOR_PRIZES", geekGuidesOnly: true, onePerConvention: false }, "tok"],
      ]);
    });

    it("can be limited to one per attendee per convention", async () => {
      setup();
      const limit = () => screen.queryByRole("checkbox", { name: /one door prize per attendee/ });
      await screen.findByText(/40 plays/);
      expect(limit()).not.toBeInTheDocument();
      await choose(/Drawing type/, "Door Prizes");
      await userEvent.click(limit()!);

      await waitFor(() => expect(button("Run Draw")).toBeEnabled());
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        `${base}/summary?type=DOOR_PRIZES&geekGuidesOnly=false&onePerConvention=true`,
        null,
        "tok"
      );
      await userEvent.click(button("Run Draw")!);
      expect(posts()[0][2]).toEqual({
        type: "DOOR_PRIZES",
        geekGuidesOnly: false,
        onePerConvention: true,
      });
    });

    it("waits for other door prizes to be certified only when limited", async () => {
      setup({ summary: { uncertifiedDoorPrizes: ["Raffle"] } });
      await choose(/Drawing type/, "Door Prizes");
      await waitFor(() => expect(button("Run Draw")).toBeEnabled());

      await userEvent.click(screen.getByRole("checkbox", { name: /one door prize per attendee/ }));
      expect(await screen.findByRole("alert")).toHaveTextContent(/Certify the door prizes for Raffle/);
      expect(button("Run Draw")).toBeDisabled();
    });

    it("can still certify a limited draw while others aren't certified", async () => {
      setup({
        draws: [[draw({ type: "DOOR_PRIZES", onePerConvention: true })]],
        summary: { uncertifiedDoorPrizes: ["Raffle"] },
      });
      expect(await screen.findByRole("alert")).toHaveTextContent(/Raffle/);
      await waitFor(() => expect(button("Certify")).toBeEnabled());
      expect(button("Redraw")).toBeDisabled();
    });

    it("keeps the type for a redraw and can be certified while entries are open", async () => {
      setup({
        draws: [[draw({ type: "DOOR_PRIZES", geekGuidesOnly: true, onePerConvention: true })]],
        summary: { playAndWinOpen: true },
      });
      expect(await screen.findByText(/^Only checked-in geek guides were entered, except those who had already won/)).toBeInTheDocument();
      expect(screen.getByText(/^Door Prizes, drawn/)).toBeInTheDocument();
      await waitFor(() => expect(button("Certify")).toBeEnabled());

      await userEvent.type(screen.getByLabelText("Reason for redrawing"), "again");
      await waitFor(() => expect(button("Redraw")).toBeEnabled());
      await userEvent.click(button("Redraw")!);
      expect(posts()[0][2]).toEqual({
        drawId: 10,
        reason: "again",
        type: "DOOR_PRIZES",
        geekGuidesOnly: true,
        onePerConvention: true,
      });
    });
  });

  it("asks which convention when there are several", async () => {
    setup({ conventionIds: [5, 6] });
    expect(button("Run Draw")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Convention/ }));
    await userEvent.click(await screen.findByRole("option", { name: "Geekway 6" }));

    expect(await screen.findByText(/40 plays/)).toBeInTheDocument();
    await userEvent.click(button("Run Draw")!);
    await waitFor(() => expect(posts()[0][1]).toBe("/draw/con/6/collection/3"));
  });

  it("says so when the collection isn't at a convention", () => {
    setup({ conventionIds: [] });
    expect(screen.getByText(/Attach this collection/)).toBeInTheDocument();
    expect(button("Run Draw")).not.toBeInTheDocument();
  });

  it.each([
    ["an error", async () => ({ ok: false, status: 500, json: async () => [] })],
    ["no connection", () => Promise.reject(new Error("offline"))],
  ])("says so when the draws can't be loaded (%s)", async (_, respond) => {
    fetchMock.mockImplementation(respond);
    renderModal();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load this collection's draws."
    );
    expect(button("Run Draw")).not.toBeInTheDocument();
  });

  it("reports a network failure while drawing and allows another try", async () => {
    setup();
    await screen.findByText(/40 plays/);
    const serve = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((method: string, url: string) =>
      method === "POST" ? Promise.reject(new Error("offline")) : serve(method, url)
    );
    await userEvent.click(button("Run Draw")!);

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button("Run Draw")).toBeEnabled());
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <DrawModal
        collection={collection}
        conventionIds={[]}
        canCertify
        disclosure={{ isOpen: false } as ReturnType<typeof useDisclosure>}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
