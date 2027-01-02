import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useDisclosure } from "@/utilities/useDisclosure";
import CollectionModal from "@/components/collection/collection-modal";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import { toastSaveError, toastNetworkError } from "@/utilities/toastFetchError";
import { toast } from "@heroui/react";
import type { Collection } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
jest.mock("@heroui/react", () => ({
  ...jest.requireActual("@heroui/react"),
  toast: jest.fn(),
}));
// The save/archive toasts render through HeroUI's global toaster; stub them so
// the failure-path assertions don't depend on that machinery being mounted.
jest.mock("@/utilities/toastFetchError", () => ({
  toastSaveError: jest.fn(),
  toastNetworkError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const usePermissionsMock = usePermissions as jest.Mock;
const toastSaveErrorMock = toastSaveError as jest.Mock;
const toastNetworkErrorMock = toastNetworkError as jest.Mock;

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

// CollectionModal reads { isOpen, onOpen, onClose } off the disclosure.
const openDisclosure = () =>
  ({ isOpen: true, onOpen: jest.fn(), onClose: jest.fn() } as unknown as ReturnType<
    typeof useDisclosure
  >);

function makeCollection(over: Partial<Collection> = {}): Collection {
  return {
    id: 5,
    name: "Strategy",
    organizationId: 7,
    public: true,
    allowWinning: false,
    prizeType: null,
    archived: false,
    ...over,
  };
}

async function choosePrizeType(name: string) {
  await userEvent.click(await screen.findByRole("button", { name: /Prize type/ }));
  await userEvent.click(await screen.findByRole("option", { name }));
}

describe("CollectionModal — edit", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 5 }) });
  });

  it("titles the modal 'Edit' and prefills the form from the collection", async () => {
    render(
      <CollectionModal
        collectionIn={makeCollection({ name: "Strategy", allowWinning: true })}
        disclosure={openDisclosure()}
      />
    );

    expect(await screen.findByText("Edit Collection")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Strategy");
    expect(screen.getByLabelText("Allow Winning")).toBeChecked();
  });

  it("PUTs the edited collection on save", async () => {
    render(
      <CollectionModal
        collectionIn={makeCollection({ id: 5, name: "Strategy", allowWinning: false })}
        disclosure={openDisclosure()}
      />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/collection/5",
      { name: "Strategy", allowWinning: false, prizeType: null },
      "tok"
    );
  });

  it("saves the chosen prize type", async () => {
    render(
      <CollectionModal
        collectionIn={makeCollection({ prizeType: "PLAY_AND_WIN" })}
        disclosure={openDisclosure()}
      />
    );
    await choosePrizeType("Door Prizes");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/collection/5",
      expect.objectContaining({ prizeType: "DOOR_PRIZES" }),
      "tok"
    );
  });

  it("can clear the prize type", async () => {
    render(
      <CollectionModal
        collectionIn={makeCollection({ prizeType: "PLAY_AND_WIN" })}
        disclosure={openDisclosure()}
      />
    );
    await choosePrizeType("Not set");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/collection/5",
      expect.objectContaining({ prizeType: null }),
      "tok"
    );
  });

  it("locks the prize type once a draw is certified", async () => {
    render(
      <CollectionModal
        collectionIn={{
          ...makeCollection({ prizeType: "PLAY_AND_WIN" }),
          draws: [{ certifiedAt: "2026-05-01T13:00:00Z" }],
        }}
        disclosure={openDisclosure()}
      />
    );
    expect(await screen.findByRole("button", { name: /Prize type/ })).toBeDisabled();
  });

  it("archives the collection after confirmation", async () => {
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    render(<CollectionModal collectionIn={makeCollection({ id: 5 })} disclosure={openDisclosure()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Archive" }));

    expect(fetchMock).toHaveBeenCalledWith("PUT", "/collection/5/archive", null, "tok");
    confirmSpy.mockRestore();
  });
});

describe("CollectionModal — create", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("titles the modal 'Create' when no collection is provided", async () => {
    render(<CollectionModal organizationId={7} disclosure={openDisclosure()} />);
    expect(await screen.findByText("Create Collection")).toBeInTheDocument();
  });

  it("POSTs a new collection to the organization", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 42 }) });
    render(<CollectionModal organizationId={7} disclosure={openDisclosure()} />);

    await userEvent.type(await screen.findByLabelText("Name"), "New Shelf");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/org/7/collections",
      { name: "New Shelf", allowWinning: false, prizeType: null },
      "tok"
    );
  });

  it("sends the chosen prize type", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 42 }) });
    render(<CollectionModal organizationId={7} disclosure={openDisclosure()} />);

    await userEvent.type(await screen.findByLabelText("Name"), "Prizes");
    await choosePrizeType("Play and Win");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/org/7/collections",
      { name: "Prizes", allowWinning: false, prizeType: "PLAY_AND_WIN" },
      "tok"
    );
  });

  it("attaches the new collection to a convention when conventionId is set", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 42 }) });
    render(
      <CollectionModal organizationId={7} conventionId={3} disclosure={openDisclosure()} />
    );

    await userEvent.type(await screen.findByLabelText("Name"), "Con Shelf");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "POST",
        "/con/3/conventionCollection/42",
        null,
        "tok"
      )
    );
  });
});

describe("CollectionModal — import", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ collectionId: 99 }) });
  });

  it("titles the modal 'Import' and uploads a multipart payload", async () => {
    render(<CollectionModal organizationId={7} importFile disclosure={openDisclosure()} />);

    expect(await screen.findByText("Import Collection")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Name"), "Imported");

    const file = new File(["a,b,c"], "import.csv", { type: "text/csv" });
    await userEvent.upload(document.querySelector('input[type="file"]') as HTMLInputElement, file);

    await userEvent.click(screen.getByRole("button", { name: "Import" }));

    const call = fetchMock.mock.calls.find((c) => c[0] === "POST" && c[1] === "/org/7/col");
    expect(call).toBeTruthy();
    const [, , body, token, , multipart] = call!;
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("name")).toBe("Imported");
    expect(token).toBe("tok");
    expect(multipart).toBe(true);
  });
});

describe("CollectionModal — import prize type", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ collectionId: 99 }) });
  });

  it.each([
    ["Door Prizes", "DOOR_PRIZES"],
    [null, null],
  ])("uploads %s as %s", async (choice, sent) => {
    render(<CollectionModal organizationId={7} importFile disclosure={openDisclosure()} />);
    await userEvent.type(await screen.findByLabelText("Name"), "Imported");
    if (choice) await choosePrizeType(choice);
    await userEvent.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      new File(["a,b,c"], "import.csv", { type: "text/csv" })
    );
    await userEvent.click(screen.getByRole("button", { name: "Import" }));

    const call = fetchMock.mock.calls.find(([, url]) => url === "/org/7/col");
    expect((call![2] as FormData).get("prizeType")).toBe(sent);
  });
});

describe("CollectionModal — load by id", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("fetches the collection by id and prefills the form", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => makeCollection({ id: 8, name: "Fetched", allowWinning: true, prizeType: "DOOR_PRIZES" }),
    });
    render(<CollectionModal collectionId={8} disclosure={openDisclosure()} />);

    expect(await screen.findByText("Edit Collection")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("GET", "/collection/8", null, "tok");
    expect(screen.getByLabelText("Name")).toHaveValue("Fetched");
    expect(screen.getByLabelText("Allow Winning")).toBeChecked();
    expect(screen.getByRole("button", { name: /Prize type/ })).toHaveTextContent("Door Prizes");
  });
});

describe("CollectionModal — import + attach", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ collectionId: 99 }) });
  });

  it("attaches the imported collection to a convention when conventionId is set", async () => {
    render(
      <CollectionModal
        organizationId={7}
        conventionId={3}
        importFile
        disclosure={openDisclosure()}
      />
    );

    await userEvent.type(await screen.findByLabelText("Name"), "Imported");
    const file = new File(["a,b,c"], "import.csv", { type: "text/csv" });
    await userEvent.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      file
    );
    await userEvent.click(screen.getByRole("button", { name: "Import" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "POST",
        "/con/3/conventionCollection/99",
        null,
        "tok"
      )
    );
  });
});

describe("CollectionModal — error handling", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    toastSaveErrorMock.mockReset();
    toastNetworkErrorMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("surfaces a save error when an edit PUT comes back non-ok", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    render(
      <CollectionModal collectionIn={makeCollection({ id: 5 })} disclosure={openDisclosure()} />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledTimes(1));
  });

  it("surfaces a network error when an edit PUT rejects", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    render(
      <CollectionModal collectionIn={makeCollection({ id: 5 })} disclosure={openDisclosure()} />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() => expect(toastNetworkErrorMock).toHaveBeenCalledTimes(1));
  });

  it("surfaces a save error when archiving comes back non-ok", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <CollectionModal collectionIn={makeCollection({ id: 5 })} disclosure={openDisclosure()} />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Archive" }));
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledTimes(1));
    confirmSpy.mockRestore();
  });
});

describe("CollectionModal — permissions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
  });

  it("hides Save and Archive from read-only viewers", async () => {
    mockPermissions({ superAdmin: false });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 5 }) });
    render(<CollectionModal collectionIn={makeCollection()} disclosure={openDisclosure()} />);

    await screen.findByText("Edit Collection");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    // The footer Close button (distinct from the modal's built-in dismiss "X",
    // which also exposes the accessible name "Close").
    expect(screen.getByText("Close")).toBeInTheDocument();
  });

  it("unlocks Save/Archive for an admin of the collection's organization", async () => {
    mockPermissions({ orgAdmin: [{ organizationId: 7, admin: true }] });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 5 }) });
    render(
      <CollectionModal
        collectionIn={makeCollection({ organizationId: 7 })}
        disclosure={openDisclosure()}
      />
    );

    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
  });

  it("unlocks Save for an org admin creating a new collection", async () => {
    mockPermissions({ orgAdmin: [{ organizationId: 7, admin: true }] });
    render(<CollectionModal organizationId={7} disclosure={openDisclosure()} />);

    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("stays read-only when the viewer has no loaded permission record", async () => {
    mockPermissions({ userData: null });
    render(
      <CollectionModal collectionIn={makeCollection()} disclosure={openDisclosure()} />
    );

    await screen.findByText("Edit Collection");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});

describe("CollectionModal — import copies", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    toastSaveErrorMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  // The modal also GETs the collection on mount, so route by method.
  async function importCopies(putResponse: unknown) {
    fetchMock.mockImplementation((method: string) =>
      Promise.resolve(
        method === "PUT" ? putResponse : { ok: true, json: async () => makeCollection({ id: 8 }) }
      )
    );
    const disclosure = openDisclosure();
    render(
      <CollectionModal
        organizationId={7}
        collectionId={8}
        importFile
        importCopiesOnly
        disclosure={disclosure}
      />
    );
    const button = await screen.findByRole("button", { name: "Import" });
    await userEvent.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      new File(["a,b,c"], "import.csv", { type: "text/csv" })
    );
    await userEvent.click(button);
    return disclosure;
  }

  it("closes once the import succeeds", async () => {
    const disclosure = await importCopies({
      ok: true,
      json: async () => ({ collectionId: 8, importCount: 1 }),
    });
    await waitFor(() => expect(disclosure.onClose).toHaveBeenCalledTimes(1));
  });

  it("stays open when the import fails", async () => {
    const disclosure = await importCopies({ ok: false, status: 400 });
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledTimes(1));
    expect(disclosure.onClose).not.toHaveBeenCalled();
  });
});

describe("CollectionModal — creating and importing", () => {
  const importFile = { importFile: true };
  const importCopies = { importFile: true, importCopiesOnly: true, collectionId: 8 };

  beforeEach(() => {
    fetchMock.mockReset();
    toastSaveErrorMock.mockReset();
    toastNetworkErrorMock.mockReset();
    jest.mocked(toast).mockClear();
    mockPermissions({ superAdmin: true });
  });

  const success = async () => ({ ok: true, json: async () => ({ id: 42, collectionId: 42 }) });
  const rejection = { ok: false, status: 403 };

  /**
   * Fill in and submit the modal. `save` answers the create or import, and
   * `attach` adding the result to the convention.
   */
  async function submit(
    props: Partial<React.ComponentProps<typeof CollectionModal>>,
    save: () => Promise<unknown>,
    attach: () => Promise<unknown> = success
  ) {
    fetchMock.mockImplementation((method: string, url: string) => {
      if (method === "GET") {
        return Promise.resolve({ ok: true, json: async () => makeCollection({ id: 8 }) });
      }
      return url.includes("/conventionCollection/") ? attach() : save();
    });
    const disclosure = openDisclosure();
    render(<CollectionModal organizationId={7} {...props} disclosure={disclosure} />);

    const submitButton = await screen.findByRole("button", {
      name: props.importFile ? "Import" : "Save",
    });
    if (!props.importCopiesOnly) {
      await userEvent.type(screen.getByLabelText("Name"), "Shelf");
      await userEvent.click(screen.getByLabelText("Allow Winning"));
    }
    if (props.importFile) {
      await userEvent.upload(
        document.querySelector('input[type="file"]') as HTMLInputElement,
        new File(["a,b,c"], "games.csv", { type: "text/csv" })
      );
    }
    await userEvent.click(submitButton);
    return disclosure.onClose;
  }

  it.each([
    ["a collection", importFile],
    ["copies", importCopies],
  ])("offers a sample CSV when importing %s", async (_name, props) => {
    fetchMock.mockResolvedValue(await success());
    render(<CollectionModal organizationId={7} {...props} disclosure={openDisclosure()} />);
    const link = await screen.findByRole("link", { name: "Download sample CSV" });
    expect(link).toHaveAttribute("href", "/samples/collection-import.csv");
    expect(link).toHaveAttribute("download", "collection-import.csv");
  });

  it("offers no sample CSV when creating", async () => {
    render(<CollectionModal organizationId={7} disclosure={openDisclosure()} />);
    await screen.findByRole("button", { name: "Save" });
    expect(screen.queryByText("Download sample CSV")).not.toBeInTheDocument();
  });

  it("sends whether winning is allowed", async () => {
    await submit({}, success);
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/org/7/collections",
      { name: "Shelf", allowWinning: true, prizeType: null },
      "tok"
    );
  });

  it.each([
    ["creating", {}],
    ["importing", importFile],
    ["creating for a convention", { conventionId: 3 }],
    ["importing for a convention", { ...importFile, conventionId: 3 }],
  ])("closes once done when %s", async (_name, props) => {
    const onClose = await submit(props, success);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it.each([
    ["creating", { conventionId: 3 }],
    ["importing", { ...importFile, conventionId: 3 }],
  ])("reports a rejection when %s, and attaches nothing", async (_name, props) => {
    const onClose = await submit(props, async () => rejection);
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledWith(rejection));
    expect(onClose).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalledWith(
      "POST",
      expect.stringContaining("/conventionCollection/"),
      null,
      "tok"
    );
  });

  it.each([
    ["creating", {}],
    ["importing", importFile],
    ["importing copies", importCopies],
  ])("reports a network failure when %s, and stays open", async (_name, props) => {
    const onClose = await submit(props, () => Promise.reject(new Error("offline")));
    await waitFor(() => expect(toastNetworkErrorMock).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["created", { conventionId: 3 }],
    ["imported", { ...importFile, conventionId: 3 }],
  ])("reports when a %s collection can't be attached, and stays open", async (_name, props) => {
    const onClose = await submit(props, success, async () => rejection);
    await waitFor(() => expect(toastSaveErrorMock).toHaveBeenCalledWith(rejection));
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["created", { conventionId: 3 }],
    ["imported", { ...importFile, conventionId: 3 }],
  ])("reports a network failure attaching a %s collection", async (_name, props) => {
    const onClose = await submit(props, success, () => Promise.reject(new Error("offline")));
    await waitFor(() => expect(toastNetworkErrorMock).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks for a file rather than importing nothing", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => makeCollection({ id: 8 }) });
    render(<CollectionModal {...importCopies} disclosure={openDisclosure()} />);
    await userEvent.click(await screen.findByRole("button", { name: "Import" }));

    expect(toast).toHaveBeenCalledWith("No file selected", expect.anything());
    expect(fetchMock).not.toHaveBeenCalledWith(
      "PUT",
      expect.anything(),
      expect.anything(),
      expect.anything(),
      undefined,
      true
    );
  });
});

describe("CollectionModal — archiving and visibility", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    toastNetworkErrorMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  afterEach(() => jest.restoreAllMocks());

  async function archive(confirmed: boolean) {
    jest.spyOn(window, "confirm").mockReturnValue(confirmed);
    const disclosure = openDisclosure();
    render(<CollectionModal collectionIn={makeCollection()} disclosure={disclosure} />);
    await userEvent.click(await screen.findByRole("button", { name: "Archive" }));
    return disclosure.onClose;
  }

  it("closes once archived", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 5 }) });
    const onClose = await archive(true);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("does not archive unless confirmed", async () => {
    const onClose = await archive(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("reports a network failure and stays open", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const onClose = await archive(true);
    await waitFor(() => expect(toastNetworkErrorMock).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("hides Save from a non-admin creating a collection", async () => {
    mockPermissions({ orgAdmin: [{ organizationId: 7, admin: false }] });
    render(<CollectionModal organizationId={7} disclosure={openDisclosure()} />);
    await screen.findByText("Create Collection");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <CollectionModal organizationId={7} disclosure={{ ...openDisclosure(), isOpen: false }} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
