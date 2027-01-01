import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GameGrid from "@/components/game/game-grid";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastSaveError: jest.fn(),
}));
// GameCard and CopyModal are exercised by their own suites; stub them here so
// GameGrid is tested in isolation.
jest.mock("@/components/game/game-card", () => ({
  __esModule: true,
  default: ({ gameId, onModalClose }: { gameId: number; onModalClose?: () => void }) => (
    <div data-testid="game-card" onClick={onModalClose}>{gameId}</div>
  ),
}));
// Stand-in for the import modal: a button that closes it, as a successful import does.
jest.mock("@/components/collection/collection-modal", () => ({
  __esModule: true,
  default: ({ disclosure }: { disclosure: { onClose: () => void } }) => (
    <button onClick={disclosure.onClose}>close import</button>
  ),
}));
jest.mock("@/components/copy/copy-modal", () => ({
  __esModule: true,
  default: ({ organizationId }: { organizationId?: number }) => (
    <div data-testid="copy-modal" data-org={String(organizationId)} />
  ),
}));

jest.mock("@/components/collection/draw-modal", () => ({
  __esModule: true,
  default: (props: { conventionIds: number[]; canCertify: boolean }) => (
    <div data-testid="draw-modal">
      {JSON.stringify([props.conventionIds, props.canCertify])}
    </div>
  ),
}));

const fetchMock = frontendFetch as jest.Mock;
const usePermissionsMock = usePermissions as jest.Mock;

function mockPermissions(
  opts: {
    superAdmin?: boolean;
    orgs?: { organizationId: number; admin: boolean }[];
    cons?: { conventionId: number; admin: boolean }[];
  } = {}
) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: { superAdmin: opts.superAdmin ?? false } },
      organizations: { data: opts.orgs ?? [] },
      conventions: { data: opts.cons ?? [] },
    },
    isLoading: false,
    isError: {},
  });
}

// The non-collection path issues a single GET /game/withCopies request.
function mockGamesResponse(body: {
  data?: { id: number }[];
  total?: number;
  totalPages?: number;
}) {
  fetchMock.mockResolvedValue({ json: async () => body });
}

describe("GameGrid", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions();
  });

  it("shows a loading indicator until the games request resolves", () => {
    // A never-resolving fetch keeps the grid in its loading state.
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<GameGrid organizationId={7} />);
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
  });

  it("renders a GameCard for each returned game", async () => {
    mockGamesResponse({ data: [{ id: 1 }, { id: 2 }, { id: 3 }], total: 3, totalPages: 1 });
    render(<GameGrid organizationId={7} />);
    expect(await screen.findAllByTestId("game-card")).toHaveLength(3);
  });

  it("requests games for the given organization", async () => {
    mockGamesResponse({ data: [], total: 0, totalPages: 1 });
    render(<GameGrid organizationId={7} />);
    await screen.findByPlaceholderText("Type a game name");
    expect(fetchMock).toHaveBeenCalledWith(
      "GET",
      expect.stringContaining("/game/withCopies?orgId=7"),
      null,
      "tok"
    );
  });

  it("renders pagination with the current page and Previous disabled on page one", async () => {
    mockGamesResponse({ data: [{ id: 1 }], total: 120, totalPages: 3 });
    render(<GameGrid organizationId={7} />);

    // Pagination is rendered both above and below the grid.
    expect(await screen.findAllByText(/Page 1 of 3\s*\(120 games\)/)).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Previous" })[0]).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Next" })[0]).toBeEnabled();
  });

  it("omits pagination when there is only one page", async () => {
    mockGamesResponse({ data: [{ id: 1 }], total: 1, totalPages: 1 });
    render(<GameGrid organizationId={7} />);
    await screen.findByTestId("game-card");
    expect(screen.queryByText(/Page 1 of/)).not.toBeInTheDocument();
  });

  it("hides the create-game button from non-admins", async () => {
    mockPermissions({ superAdmin: false });
    mockGamesResponse({ data: [], total: 0, totalPages: 1 });
    render(<GameGrid organizationId={7} />);
    await screen.findByPlaceholderText("Type a game name");
    expect(screen.queryByRole("button", { name: "Create Game" })).not.toBeInTheDocument();
  });

  it("shows the create-game button to super admins", async () => {
    mockPermissions({ superAdmin: true });
    mockGamesResponse({ data: [], total: 0, totalPages: 1 });
    render(<GameGrid organizationId={7} />);
    expect(
      await screen.findByRole("button", { name: "Create Game" })
    ).toBeInTheDocument();
  });

  // Collection mode with no org in the URL (/dashboard/collection/[colId]):
  // GET /collection/:id, then GET /collection/:id/copiesByGames.
  describe("collection without an organizationId prop", () => {
    function mockCollectionResponses() {
      fetchMock.mockImplementation((_method: string, url: string) =>
        Promise.resolve({
          json: async () =>
            url.includes("/copiesByGames")
              ? { name: "Main Library", games: [{ id: 1 }], total: 1, totalPages: 1 }
              : { id: 3, name: "Main Library", organizationId: 9 },
        })
      );
    }

    it("does not send orgId=NaN/undefined to copiesByGames", async () => {
      mockCollectionResponses();
      render(<GameGrid collectionId={3} />);
      await screen.findByTestId("game-card");

      const urls = fetchMock.mock.calls.map((c) => c[1] as string);
      expect(urls).toContain("/collection/3");
      expect(urls.some((u) => u.startsWith("/collection/3/copiesByGames?"))).toBe(true);
      expect(urls.some((u) => /orgId=(NaN|undefined)/.test(u))).toBe(false);
    });

    it("passes the collection's organization to the copy modal", async () => {
      mockPermissions({ superAdmin: true });
      mockCollectionResponses();
      render(<GameGrid collectionId={3} />);
      await screen.findByTestId("game-card");

      expect(screen.queryByTestId("copy-modal")).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Create Game" }));
      expect(screen.getByTestId("copy-modal")).toHaveAttribute("data-org", "9");
    });

    it("grants edit controls to admins of the collection's organization", async () => {
      mockPermissions({ orgs: [{ organizationId: 9, admin: true }] });
      mockCollectionResponses();
      render(<GameGrid collectionId={3} />);

      expect(
        await screen.findByRole("button", { name: "Create Game" })
      ).toBeInTheDocument();
    });

    it("stays read-only for non-admins of the collection's organization", async () => {
      mockPermissions({ orgs: [{ organizationId: 9, admin: false }] });
      mockCollectionResponses();
      render(<GameGrid collectionId={3} />);
      await screen.findByTestId("game-card");

      expect(screen.queryByRole("button", { name: "Create Game" })).not.toBeInTheDocument();
    });
  });
});

describe("GameGrid — refresh on modal close", () => {
  function mockCollection(games: { id: number }[]) {
    fetchMock.mockImplementation((_method: string, url: string) =>
      Promise.resolve({
        json: async () =>
          url.includes("/copiesByGames")
            ? { name: "Main", games, total: games.length, totalPages: 1 }
            : { id: 3, name: "Main", organizationId: 9 },
      })
    );
  }

  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  describe("draw button", () => {
    const drawButton = () => screen.queryByRole("button", { name: "Draw Prizes" });

    async function renderCollection(allowWinning: boolean) {
      fetchMock.mockImplementation((_method: string, url: string) =>
        Promise.resolve({
          json: async () =>
            url.includes("/copiesByGames")
              ? { name: "Play and Win", games: [{ id: 1 }], total: 1, totalPages: 1 }
              : {
                  id: 3,
                  name: "Play and Win",
                  organizationId: 9,
                  allowWinning,
                  conventions: [{ conventionId: 5 }, { conventionId: 6 }],
                },
        })
      );
      render(<GameGrid collectionId={3} />);
      await screen.findByTestId("game-card");
    }

    it("lets an organization admin draw at any convention and certify", async () => {
      mockPermissions({ orgs: [{ organizationId: 9, admin: true }] });
      await renderCollection(true);
      await userEvent.click(drawButton()!);
      expect(screen.getByTestId("draw-modal")).toHaveTextContent("[[5,6],true]");
    });

    it("lets a convention admin draw at their convention only", async () => {
      mockPermissions({ cons: [{ conventionId: 6, admin: true }] });
      await renderCollection(true);
      expect(screen.queryByRole("button", { name: "Create Game" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Import Copies" })).not.toBeInTheDocument();
      await userEvent.click(drawButton()!);
      expect(screen.getByTestId("draw-modal")).toHaveTextContent("[[6],false]");
    });

    it("is hidden when winning isn't enabled", async () => {
      mockPermissions({ superAdmin: true });
      await renderCollection(false);
      expect(screen.getByRole("button", { name: "Import Copies" })).toBeInTheDocument();
      expect(drawButton()).not.toBeInTheDocument();
    });

    it("is hidden from everyone else", async () => {
      mockPermissions({ cons: [{ conventionId: 5, admin: false }, { conventionId: 8, admin: true }] });
      await renderCollection(true);
      expect(drawButton()).not.toBeInTheDocument();
    });
  });

  it("shows imported games when the import modal closes", async () => {
    mockCollection([{ id: 1 }]);
    render(<GameGrid collectionId={3} />);
    await screen.findByTestId("game-card");

    await userEvent.click(screen.getByRole("button", { name: "Import Copies" }));
    mockCollection([{ id: 1 }, { id: 2 }]);
    await userEvent.click(await screen.findByText("close import"));

    await waitFor(() => expect(screen.getAllByTestId("game-card")).toHaveLength(2));
  });

  it("drops a deleted game when its card's modal closes", async () => {
    mockCollection([{ id: 1 }, { id: 2 }]);
    render(<GameGrid collectionId={3} />);
    const cards = await screen.findAllByTestId("game-card");

    mockCollection([{ id: 2 }]);
    await userEvent.click(cards[0]);

    await waitFor(() => expect(screen.getAllByTestId("game-card")).toHaveLength(1));
  });
});

describe("GameGrid — page size and refresh", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mockPermissions();
    mockGamesResponse({ data: [{ id: 1 }], total: 1, totalPages: 1 });
  });

  it("re-fetches with the chosen number of results", async () => {
    render(<GameGrid organizationId={7} />);

    await userEvent.click(await screen.findByRole("button", { name: /Max Results/ }));
    await userEvent.click(await screen.findByRole("option", { name: "500 Games" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        "/game/withCopies?orgId=7&limit=500&page=1&filter=",
        null,
        "tok"
      )
    );
    expect(await screen.findByTestId("game-card")).toBeInTheDocument();
  });

  it("refreshes itself every minute", async () => {
    jest.useFakeTimers();
    try {
      render(<GameGrid organizationId={7} />);
      await act(async () => {});
      expect(screen.getAllByTestId("game-card")).toHaveLength(1);

      mockGamesResponse({ data: [{ id: 1 }, { id: 2 }], total: 2, totalPages: 1 });
      await act(async () => jest.advanceTimersByTime(59_000));
      expect(screen.getAllByTestId("game-card")).toHaveLength(1);
      await act(async () => jest.advanceTimersByTime(1_000));
      expect(screen.getAllByTestId("game-card")).toHaveLength(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("shows the collection's name as a header when asked to", async () => {
    fetchMock.mockImplementation(async (_method: string, url: string) => ({
      json: async () =>
        url.includes("/copiesByGames")
          ? { name: "Main Library", games: [] }
          : { id: 3, organizationId: 9 },
    }));
    render(<GameGrid collectionId={3} showHeader />);
    expect(
      await screen.findByRole("heading", { name: "Collection: Main Library" })
    ).toBeInTheDocument();
  });
});

describe("GameGrid — plays export", () => {
  /** Catch the download, which jsdom can't perform, and report what was saved. */
  function captureDownload() {
    const saved: { name: string; href: string; blob: Blob }[] = [];
    let blob: Blob;
    URL.createObjectURL = jest.fn((source: Blob) => {
      blob = source;
      return "blob:export";
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = jest.fn();
    jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        saved.push({ name: this.download, href: this.href, blob });
      });
    return saved;
  }

  const { createObjectURL, revokeObjectURL } = URL;
  afterEach(() => {
    jest.restoreAllMocks();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  /** Render as an admin and press export, answering it with `response`. */
  async function exportPlays(response: () => Promise<unknown>) {
    fetchMock.mockReset();
    jest.mocked(toastSaveError).mockClear();
    jest.mocked(toastNetworkError).mockClear();
    mockPermissions({ superAdmin: true });
    fetchMock.mockImplementation((_method: string, url: string) => {
      if (url.includes("/exportPlays")) return response();
      return Promise.resolve({
        json: async () =>
          url.includes("/copiesByGames")
            ? { name: "Main", games: [{ id: 1 }], total: 1, totalPages: 1 }
            : { id: 3, name: "Main", organizationId: 9 },
      });
    });
    render(<GameGrid collectionId={3} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Export Collection Plays" })
    );
  }

  it.each([
    ["Main", "Main-plays.csv"],
    [undefined, "collection-plays.csv"],
  ])("downloads the plays of a collection named %s as %s", async (collectionName, name) => {
    const saved = captureDownload();
    await exportPlays(async () => ({
      ok: true,
      json: async () => ({ csvText: "game,plays", collectionName }),
    }));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ name, href: "blob:export" });
    expect(saved[0].blob.type).toBe("text/csv");
    expect(saved[0].blob.size).toBe("game,plays".length);
    expect(fetchMock).toHaveBeenCalledWith("GET", "/collection/3/exportPlays", null, "tok");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:export");
  });

  it("reports a refused export without downloading anything", async () => {
    const saved = captureDownload();
    const response = { ok: false, status: 403 };
    await exportPlays(async () => response);

    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(response));
    await act(async () => {});
    expect(toastNetworkError).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it("reports a network failure", async () => {
    const saved = captureDownload();
    await exportPlays(() => Promise.reject(new Error("offline")));

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    expect(saved).toEqual([]);
  });
});
