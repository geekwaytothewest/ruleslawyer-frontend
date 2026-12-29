import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import GameCard from "@/components/game/game-card";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import type { GameWithCopies } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
// Isolate GameCard from its (heroui / fetch heavy) children.
jest.mock("@/components/game/game-modal", () => ({
  __esModule: true,
  default: ({ disclosure }: { disclosure: { isOpen: boolean; onClose: () => void } }) =>
    disclosure.isOpen ? <button onClick={disclosure.onClose}>close modal</button> : null,
}));
jest.mock("@/components/copy/copy-bubbles", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/boardgamegeek/board-game-geek", () => ({ __esModule: true, default: () => null }));
jest.mock("@/utilities/swr/usePermissions");

const usePermissionsMock = usePermissions as jest.Mock;

// Build the permissions shape GameCard reads: user.data.superAdmin and
// organizations.data[].{organizationId, admin}.
function mockPermissions(opts: {
  superAdmin?: boolean;
  orgAdmin?: { organizationId: number; admin: boolean }[];
} = {}) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: { superAdmin: opts.superAdmin ?? false } },
      organizations: { data: opts.orgAdmin ?? [] },
      conventions: { data: [] },
    },
    isLoading: false,
    isError: {},
  });
}

function makeGame(over: Partial<GameWithCopies> = {}): GameWithCopies {
  return {
    id: 1,
    organizationId: 7,
    name: "Catan",
    copies: [],
    bggId: null,
    ...over,
  } as unknown as GameWithCopies;
}

describe("GameCard — readOnly access logic", () => {
  beforeEach(() => usePermissionsMock.mockReset());

  it("isn't a button for an archived game, even for an admin", async () => {
    mockPermissions({ superAdmin: true });
    render(<GameCard gameIn={makeGame()} gameId={1} archived />);
    expect(await screen.findByText("Catan")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("labels the card 'Edit' for a super admin", async () => {
    mockPermissions({ superAdmin: true });
    render(<GameCard gameIn={makeGame()} gameId={1} />);
    expect(
      await screen.findByRole("button", { name: "Edit Catan" })
    ).toBeInTheDocument();
  });

  it("labels the card 'Edit' for an admin of the game's organization", async () => {
    mockPermissions({ orgAdmin: [{ organizationId: 7, admin: true }] });
    render(<GameCard gameIn={makeGame({ organizationId: 7 })} gameId={1} />);
    expect(
      await screen.findByRole("button", { name: "Edit Catan" })
    ).toBeInTheDocument();
  });

  it("isn't a button for a non-admin of the game's organization", async () => {
    mockPermissions({ orgAdmin: [{ organizationId: 7, admin: false }] });
    render(<GameCard gameIn={makeGame({ organizationId: 7 })} gameId={1} />);
    expect(await screen.findByText("Catan")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("GameCard — rendering", () => {
  beforeEach(() => mockPermissions({ superAdmin: true }));

  it("falls back to a placeholder name when the game name is empty", async () => {
    render(<GameCard gameIn={makeGame({ name: "" })} gameId={1} />);
    expect(await screen.findByText("[unknown name]")).toBeInTheDocument();
    // Empty name also feeds the "game" word into the aria-label.
    expect(screen.getByRole("button", { name: "Edit game" })).toBeInTheDocument();
  });

  it("points the cover <img> at the backend cover route for the game id", async () => {
    render(<GameCard gameIn={makeGame({ id: 42 })} gameId={42} />);
    const img = await screen.findByRole("img", { name: "Catan" });
    expect(img.getAttribute("src")).toMatch(/\/game\/42\/cover$/);
  });

  it("busts the cover cache with a ?v= param keyed on lastBGGSync", async () => {
    render(
      <GameCard gameIn={makeGame({ id: 42, lastBGGSync: "2026-06-02T00:00:00Z" })} gameId={42} />
    );
    const img = await screen.findByRole("img", { name: "Catan" });
    expect(img.getAttribute("src")).toMatch(
      /\/game\/42\/cover\?v=2026-06-02T00%3A00%3A00Z$/
    );
  });

  it("falls back to the library icon when the cover image fails to load", async () => {
    render(<GameCard gameIn={makeGame()} gameId={1} />);
    const img = await screen.findByRole("img", { name: "Catan" });

    // The cover route 404s for a game with no art; the browser fires onError.
    fireEvent.error(img);

    await waitFor(() =>
      expect(screen.queryByRole("img")).not.toBeInTheDocument()
    );
  });

  it("re-shows the cover when new art arrives for a game that previously had none", async () => {
    // Game starts with no cover: the route 404s and we fall back to the icon.
    const { rerender } = render(
      <GameCard gameIn={makeGame({ id: 42 })} gameId={42} />
    );
    fireEvent.error(await screen.findByRole("img", { name: "Catan" }));
    await waitFor(() =>
      expect(screen.queryByRole("img")).not.toBeInTheDocument()
    );

    // A BGG sync adds art and bumps lastBGGSync, changing the cover URL. The
    // error flag must reset so the new art renders — keying the reset on the
    // game id alone left the placeholder stuck since the id never changed.
    rerender(
      <GameCard
        gameIn={makeGame({ id: 42, lastBGGSync: "2026-06-02T00:00:00Z" })}
        gameId={42}
      />
    );

    const img = await screen.findByRole("img", { name: "Catan" });
    expect(img.getAttribute("src")).toMatch(/\?v=2026-06-02T00%3A00%3A00Z$/);
  });
});

describe("GameCard — refresh on modal close", () => {
  const fetchMock = frontendFetch as jest.Mock;

  beforeEach(() => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("asks the parent list to refresh instead of refetching the game itself", async () => {
    const onModalClose = jest.fn();
    render(<GameCard gameIn={makeGame()} gameId={1} onModalClose={onModalClose} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit Catan" }));
    fireEvent.click(screen.getByText("close modal"));

    expect(onModalClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refetches the game itself when it has no parent list", async () => {
    fetchMock.mockResolvedValue({ json: async () => makeGame({ name: "Azul" }) });
    render(<GameCard gameIn={makeGame()} gameId={1} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit Catan" }));
    fireEvent.click(screen.getByText("close modal"));

    expect(await screen.findByText("Azul")).toBeInTheDocument();
  });
});

describe("GameCard — without a game handed down", () => {
  const fetchMock = frontendFetch as jest.Mock;
  beforeEach(() => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("loads the game by id", async () => {
    fetchMock.mockResolvedValue({ json: async () => makeGame({ id: 8, name: "Azul" }) });
    render(<GameCard gameId={8} />);

    expect(await screen.findByRole("button", { name: "Edit Azul" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("GET", "/game/8", null, "tok");
  });

  it("shows nothing when there is no such game", async () => {
    fetchMock.mockResolvedValue({ json: async () => null });
    const { container } = render(<GameCard gameId={8} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

describe("GameCard — opening", () => {
  beforeEach(() => jest.spyOn(window, "alert").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it.each(["Enter", " "])("opens the editor with the %j key", async (key) => {
    mockPermissions({ superAdmin: true });
    render(<GameCard gameIn={makeGame()} gameId={1} />);
    fireEvent.keyDown(await screen.findByRole("button", { name: "Edit Catan" }), { key });
    expect(screen.getByText("close modal")).toBeInTheDocument();
  });

  it("ignores other keys, and keys pressed in something inside the card", async () => {
    mockPermissions({ superAdmin: true });
    render(<GameCard gameIn={makeGame()} gameId={1} />);
    fireEvent.keyDown(await screen.findByRole("button", { name: "Edit Catan" }), { key: "a" });
    fireEvent.keyDown(screen.getByText("Catan"), { key: "Enter" });
    expect(screen.queryByText("close modal")).not.toBeInTheDocument();
  });

  it("does nothing, popups included, for a read-only viewer", async () => {
    usePermissionsMock.mockReturnValue({
      permissions: { user: {}, organizations: { data: [] }, conventions: { data: [] } },
    });
    render(<GameCard gameIn={makeGame()} gameId={1} />);
    const name = await screen.findByText("Catan");
    fireEvent.click(name);
    fireEvent.keyDown(name, { key: "Enter" });
    expect(window.alert).not.toHaveBeenCalled();
    expect(screen.queryByText("close modal")).not.toBeInTheDocument();
  });
});
