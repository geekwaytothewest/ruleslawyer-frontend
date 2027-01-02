import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useDisclosure } from "@/utilities/useDisclosure";
import CopyModal from "@/components/copy/copy-modal";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import {
  toastSaveError,
  toastNetworkError,
  toastDeleteError,
  toastDeleteNetworkError,
} from "@/utilities/toastFetchError";
import type { CopyForEditor } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
// The save/delete toasts render through HeroUI's global toaster; stub them so
// the failure-path assertions don't depend on that machinery being mounted.
jest.mock("@/utilities/toastFetchError", () => ({
  toastSaveError: jest.fn(),
  toastNetworkError: jest.fn(),
  toastDeleteError: jest.fn(),
  toastDeleteNetworkError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const usePermissionsMock = usePermissions as jest.Mock;
const toastSaveErrorMock = toastSaveError as jest.Mock;
const toastNetworkErrorMock = toastNetworkError as jest.Mock;
const toastDeleteErrorMock = toastDeleteError as jest.Mock;
const toastDeleteNetworkErrorMock = toastDeleteNetworkError as jest.Mock;

function mockPermissions(opts: {
  superAdmin?: boolean;
  orgAdmin?: { organizationId: number; admin: boolean }[];
  userData?: null;
} = {}) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: opts.userData === null ? null : { superAdmin: opts.superAdmin ?? false } },
      organizations: { data: opts.orgAdmin ?? [] },
      conventions: { data: [] },
    },
    isLoading: false,
    isError: {},
  });
}

// CopyModal fires several requests on mount (collections list, game-autocomplete
// via useAsyncList) plus the save/delete call. Route them by URL.
function routeFetch() {
  fetchMock.mockImplementation((method: string, url: string) => {
    if (method === "DELETE") return Promise.resolve({ ok: true });
    if (url.includes("/autocomplete")) {
      return Promise.resolve({ json: async () => [{ id: 11, name: "Other Game" }] });
    }
    if (url.includes("/collections")) {
      return Promise.resolve({ json: async () => [{ id: 3, name: "Main" }] });
    }
    // save (PUT/POST) response
    return Promise.resolve({
      ok: true,
      json: async () => ({ collection: {}, collectionId: 3, game: {}, gameId: 10 }),
    });
  });
}

const openDisclosure = () =>
  ({ isOpen: true, onOpen: jest.fn(), onClose: jest.fn() } as unknown as ReturnType<
    typeof useDisclosure
  >);

function makeCopy(over: Partial<CopyForEditor> = {}): CopyForEditor {
  return {
    id: 5,
    gameId: 10,
    organizationId: 7,
    collectionId: 3,
    barcodeLabel: "A-1",
    barcode: "001",
    winnable: false,
    comments: "a note",
    dateAdded: "2026-01-01",
    dateRetired: null,
    winnerId: null,
    game: { id: 10, name: "Catan" } as CopyForEditor["game"],
    collection: { id: 3, name: "Main", organizationId: 7, public: true, allowWinning: false, archived: false },
    ...over,
  } as CopyForEditor;
}

describe("CopyModal — titles", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
    routeFetch();
  });

  it("titles an edit with the game name and barcode label", async () => {
    render(<CopyModal copyIn={makeCopy()} disclosure={openDisclosure()} />);
    expect(await screen.findByText("Catan (A-1)")).toBeInTheDocument();
  });

  it("titles a create modal 'Create Copy'", async () => {
    render(<CopyModal organizationId={7} disclosure={openDisclosure()} />);
    expect(await screen.findByText("Create Copy")).toBeInTheDocument();
  });
});

describe("CopyModal — edit actions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
    routeFetch();
  });

  it("offers the saved copy's label until something on it is edited", async () => {
    render(<CopyModal copyIn={makeCopy()} disclosure={openDisclosure()} />);
    const button = await screen.findByRole("button", { name: "Print Label" });
    await userEvent.type(screen.getByLabelText("Barcode Label"), "2");
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Barcode Label"), "{backspace}");
    await userEvent.click(button);
    expect(await screen.findByText("Print Labels - Catan (A-1)")).toBeInTheDocument();
  });

  it("prefills the comments field from the copy", async () => {
    render(<CopyModal copyIn={makeCopy({ comments: "a note" })} disclosure={openDisclosure()} />);
    expect(await screen.findByLabelText("Comments")).toHaveValue("a note");
  });

  it.each([
    ["follows a changed label", "*00042*", "*00043*"],
    ["is kept when it was set by hand", "*777*", "*777*"],
  ])("the barcode %s", async (_, barcode, expected) => {
    render(
      <CopyModal copyIn={makeCopy({ barcodeLabel: "42", barcode })} disclosure={openDisclosure()} />
    );
    await userEvent.type(await screen.findByLabelText("Barcode Label"), "{backspace}3");

    expect(screen.getByLabelText("Barcode")).toHaveValue(expected);
  });

  it("PUTs the copy with its prefilled fields on save", async () => {
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    const call = fetchMock.mock.calls.find((c) => c[0] === "PUT" && c[1] === "/copy/5");
    expect(call).toBeTruthy();
    // The prefill effect restores every field, including comments, so an
    // untouched edit round-trips the original values.
    expect(call![2]).toEqual({
      collectionId: 3,
      winnable: false,
      barcodeLabel: "A-1",
      barcode: "001",
      comments: "a note",
      gameId: 10,
    });
  });

  it("deletes the copy after confirmation", async () => {
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("DELETE", "/copy/5", null, "tok")
    );
    expect(confirmSpy).toHaveBeenCalledWith("Are you sure you want to delete this copy?");
    confirmSpy.mockRestore();
  });

  it("does not delete when confirmation is dismissed", async () => {
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(false);
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));

    expect(fetchMock).not.toHaveBeenCalledWith("DELETE", "/copy/5", null, "tok");
    confirmSpy.mockRestore();
  });
});

describe("CopyModal — permissions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    routeFetch();
  });

  it("hides Save and Delete from read-only viewers", async () => {
    mockPermissions({ superAdmin: false });
    render(<CopyModal copyIn={makeCopy()} disclosure={openDisclosure()} />);

    await screen.findByText("Catan (A-1)");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("unlocks Save/Delete for an admin of the copy's organization", async () => {
    mockPermissions({ orgAdmin: [{ organizationId: 7, admin: true }] });
    render(<CopyModal copyIn={makeCopy({ organizationId: 7 })} disclosure={openDisclosure()} />);

    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("unlocks Save for a non-super-admin creating a copy in an organization", async () => {
    mockPermissions({ superAdmin: false });
    render(<CopyModal organizationId={7} disclosure={openDisclosure()} />);

    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("stays read-only when the viewer has no loaded permission record", async () => {
    mockPermissions({ userData: null });
    render(<CopyModal copyIn={makeCopy()} disclosure={openDisclosure()} />);

    await screen.findByText("Catan (A-1)");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  describe("in a collection that allows winning", () => {
    beforeEach(() => {
      mockPermissions({ superAdmin: true });
      fetchMock.mockImplementation(async (_method: string, url: string) => ({
        ok: true,
        json: async () =>
          url.includes("/collections")
            ? [
                { id: 3, name: "Main", allowWinning: true },
                { id: 4, name: "Library", allowWinning: false },
              ]
            : [],
      }));
    });
    const saved = (method: string) =>
      fetchMock.mock.calls.find(([m]) => m === method)?.[2];

    it("can mark a copy winnable when it comes without its collection", async () => {
      render(<CopyModal copyIn={makeCopy({ collection: undefined })} disclosure={openDisclosure()} />);

      await userEvent.click(await screen.findByLabelText("Winnable"));
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(saved("PUT")).toMatchObject({ collectionId: 3, winnable: true });
    });

    it("starts a new copy winnable to match the chosen collection", async () => {
      render(<CopyModal organizationId={7} disclosure={openDisclosure()} />);
      const choose = async (name: string) => {
        await userEvent.click(await screen.findByRole("button", { name: /Collection/ }));
        await userEvent.click(await screen.findByRole("option", { name }));
      };

      await choose("Main");
      expect(await screen.findByLabelText("Winnable")).toBeChecked();
      await choose("Library");
      expect(screen.queryByLabelText("Winnable")).not.toBeInTheDocument();
    });
  });

  it("hides the Winnable checkbox when the collection doesn't allow winning", async () => {
    mockPermissions({ superAdmin: true });
    render(<CopyModal copyIn={makeCopy()} disclosure={openDisclosure()} />);

    await screen.findByText("Catan (A-1)");
    expect(screen.queryByLabelText("Winnable")).not.toBeInTheDocument();
  });

  it("goes by the copy's own collection when the list can't be loaded", async () => {
    mockPermissions({ superAdmin: true });
    fetchMock.mockRejectedValue(new Error("offline"));
    render(
      <CopyModal
        copyIn={makeCopy({
          collection: {
            id: 3,
            name: "Main",
            organizationId: 7,
            public: true,
            allowWinning: true,
            prizeType: null,
            archived: false,
          },
        })}
        disclosure={openDisclosure()}
      />
    );

    expect(await screen.findByLabelText("Winnable")).toBeInTheDocument();
  });
});

describe("CopyModal — load by id", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("fetches the copy by id and titles the modal from it", async () => {
    fetchMock.mockImplementation((_method: string, url: string) => {
      if (url === "/copy/5") {
        return Promise.resolve({ json: async () => makeCopy({ id: 5 }) });
      }
      if (url.includes("/autocomplete")) {
        return Promise.resolve({ json: async () => [] });
      }
      if (url.includes("/collections")) {
        return Promise.resolve({ json: async () => [{ id: 3, name: "Main" }] });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    render(<CopyModal copyId={5} disclosure={openDisclosure()} />);

    expect(await screen.findByText("Catan (A-1)")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("GET", "/copy/5", null, "tok");
  });
});

describe("CopyModal — error handling", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    toastSaveErrorMock.mockReset();
    toastNetworkErrorMock.mockReset();
    toastDeleteErrorMock.mockReset();
    toastDeleteNetworkErrorMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  // Route the supporting requests (collections / autocomplete) to benign data,
  // and let the test override the save/delete outcome.
  function routeWithSave(saveResult: Promise<unknown>) {
    fetchMock.mockImplementation((_method: string, url: string) => {
      if (url.includes("/autocomplete")) {
        return Promise.resolve({ json: async () => [{ id: 11, name: "Other Game" }] });
      }
      if (url.includes("/collections")) {
        return Promise.resolve({ json: async () => [{ id: 3, name: "Main" }] });
      }
      return saveResult;
    });
  }

  it("surfaces a save error when an edit PUT comes back non-ok", async () => {
    routeWithSave(Promise.resolve({ ok: false, status: 500 }));
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledTimes(1));
  });

  it("surfaces a network error when an edit PUT rejects", async () => {
    routeWithSave(Promise.reject(new Error("offline")));
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() => expect(toastNetworkErrorMock).toHaveBeenCalledTimes(1));
  });

  it("surfaces a delete error when the DELETE comes back non-ok", async () => {
    routeWithSave(Promise.resolve({ ok: false, status: 500 }));
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(toastDeleteErrorMock).toHaveBeenCalledTimes(1));
    confirmSpy.mockRestore();
  });

  it("surfaces a delete network error when the DELETE rejects", async () => {
    routeWithSave(Promise.reject(new Error("offline")));
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    render(<CopyModal copyIn={makeCopy({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(toastDeleteNetworkErrorMock).toHaveBeenCalledTimes(1));
    confirmSpy.mockRestore();
  });
});

describe("CopyModal — creating", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    toastSaveErrorMock.mockReset();
    toastNetworkErrorMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  /** Fill in the form, picking `gameOption` from the games, and save. */
  async function create(gameOption: string, save: () => Promise<unknown>) {
    fetchMock.mockImplementation((method: string, url: string) => {
      if (method === "POST") return save();
      return Promise.resolve({
        json: async () =>
          url.includes("/autocomplete")
            ? [{ id: 11, name: "Catan" }]
            : [{ id: 3, name: "Main" }],
      });
    });
    const disclosure = openDisclosure();
    render(<CopyModal organizationId={7} disclosure={disclosure} />);

    await userEvent.click(await screen.findByRole("button", { name: /Collection/ }));
    await userEvent.click(await screen.findByRole("option", { name: "Main" }));
    await userEvent.type(screen.getByPlaceholderText("Type to search..."), "Cat");
    await userEvent.click(await screen.findByRole("option", { name: gameOption }));
    expect(screen.getByPlaceholderText("Type to search...")).toHaveValue(gameOption);
    if (gameOption === NEW_GAME) {
      await userEvent.type(await screen.findByLabelText("New Game Name"), "Azul");
    }
    await userEvent.type(screen.getByLabelText("Barcode Label"), "A-9");
    expect(screen.getByLabelText("Barcode")).toHaveValue("*00A-9*");
    await userEvent.clear(screen.getByLabelText("Barcode"));
    await userEvent.type(screen.getByLabelText("Barcode"), "009");
    await userEvent.type(screen.getByLabelText("Comments"), "new");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    return disclosure.onClose;
  }

  const NEW_GAME = "--- NEW GAME ---";

  it.each([
    ["an existing game", "Catan", { connect: { id: 11 } }],
    ["a new game", NEW_GAME, { create: { organizationId: 7, name: "Azul" } }],
  ])("POSTs a copy of %s, then closes", async (_name, option, game) => {
    const onClose = await create(option, async () => ({ ok: true }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/org/7/col/3/copy",
      { winnable: false, barcodeLabel: "A-9", barcode: "009", comments: "new", game },
      "tok"
    );
  });

  it("puts the chosen game's name back over half-typed text", async () => {
    await create("Catan", async () => ({ ok: false, status: 409 }));
    const input = screen.getByPlaceholderText("Type to search...");
    await userEvent.type(input, "{backspace}{backspace}");
    expect(input).toHaveValue("Cat");
    await userEvent.tab();

    await waitFor(() => expect(input).toHaveValue("Catan"));
  });

  it("clears text that no game was chosen for", async () => {
    routeFetch();
    render(<CopyModal organizationId={7} disclosure={openDisclosure()} />);
    const input = await screen.findByPlaceholderText("Type to search...");
    await userEvent.type(input, "Cat");
    await userEvent.tab();

    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("looks up names with special characters", async () => {
    routeFetch();
    render(<CopyModal organizationId={7} disclosure={openDisclosure()} />);
    await userEvent.type(await screen.findByPlaceholderText("Type to search..."), "a/b?");

    await waitFor(() =>
      expect(fetchMock.mock.calls.map((call) => call[1])).toContain(
        "/org/7/games/autocomplete/a%2Fb%3F"
      )
    );
  });

  it.each([true, false])(
    "starts in the default collection (allows winning: %s)",
    async (allowWinning) => {
      fetchMock.mockImplementation(async () => ({
        json: async () => [{ id: 3, name: "Main", allowWinning }],
      }));
      render(
        <CopyModal
          organizationId={7}
          defaultCollection={{ id: 3, allowWinning }}
          disclosure={openDisclosure()}
        />
      );

      expect(await screen.findByRole("button", { name: /Main/ })).toBeInTheDocument();
      if (allowWinning) {
        expect(screen.getByRole("checkbox", { name: "Winnable" })).toBeChecked();
      } else {
        expect(screen.queryByRole("checkbox", { name: "Winnable" })).not.toBeInTheDocument();
      }
    }
  );

  it("reports a rejection and stays open", async () => {
    const response = { ok: false, status: 409 };
    const onClose = await create("Catan", async () => response);
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledWith(response));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("reports a network failure and stays open", async () => {
    const onClose = await create("Catan", () => Promise.reject(new Error("offline")));
    await waitFor(() => expect(toastNetworkErrorMock).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });
});
