import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CollectionCard from "@/components/collection/collection-card";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import {
  toastDeleteError,
  toastDeleteNetworkError,
  toastDetachError,
  toastDetachNetworkError,
} from "@/utilities/toastFetchError";
import type { CollectionWithCount } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
jest.mock("@/utilities/toastFetchError", () => ({
  toastDeleteError: jest.fn(),
  toastDeleteNetworkError: jest.fn(),
  toastDetachError: jest.fn(),
  toastDetachNetworkError: jest.fn(),
}));
// Stand-in for the edit modal: a button that closes it, as a save does.
jest.mock("@/components/collection/collection-modal", () => ({
  __esModule: true,
  default: ({ disclosure }: { disclosure: { onClose: () => void } }) => (
    <button onClick={disclosure.onClose}>close edit</button>
  ),
}));

const fetchMock = frontendFetch as jest.Mock;
const usePermissionsMock = usePermissions as jest.Mock;

function mockPermissions(opts: { superAdmin?: boolean } = {}) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: { superAdmin: opts.superAdmin ?? false } },
      organizations: { data: [] },
      conventions: { data: [] },
    },
    isLoading: false,
    isError: {},
  });
}

function makeCollection(over: Partial<CollectionWithCount> = {}): CollectionWithCount {
  return {
    id: 1,
    name: "Strategy Games",
    organizationId: 7,
    public: true,
    allowWinning: false,
    prizeType: null,
    archived: false,
    _count: { copies: 0, conventions: 0 },
    conventions: [],
    ...over,
  };
}

describe("CollectionCard — display", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions();
  });

  it("renders the collection name and copy count", async () => {
    render(
      <CollectionCard
        collectionIn={makeCollection({ _count: { copies: 12, conventions: 0 } })}
        onDeleted={jest.fn()}
      />
    );
    expect(await screen.findByText("Strategy Games")).toBeInTheDocument();
    expect(screen.getByText("Copies:").closest("p")).toHaveTextContent(
      "Copies: 12",
    );
  });

  it("falls back to a placeholder name when empty", async () => {
    render(<CollectionCard collectionIn={makeCollection({ name: "" })} onDeleted={jest.fn()} />);
    expect(await screen.findByText("[unknown collection]")).toBeInTheDocument();
  });

  it("marks archived collections with a lock and no edit button", async () => {
    mockPermissions({ superAdmin: true });
    render(<CollectionCard collectionIn={makeCollection({ archived: true })} onDeleted={jest.fn()} />);
    expect(await screen.findByText("Archived")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit/ })).not.toBeInTheDocument();
  });

  it("shows a trophy when the collection allows winning", async () => {
    render(<CollectionCard collectionIn={makeCollection({ allowWinning: true })} onDeleted={jest.fn()} />);
    expect(await screen.findByText("Allows winning")).toBeInTheDocument();
  });
});

describe("CollectionCard — prizes", () => {
  beforeEach(() => mockPermissions());

  it.each([
    ["PLAY_AND_WIN", "Play and Win", "Door Prizes"],
    ["DOOR_PRIZES", "Door Prizes", "Play and Win"],
  ] as const)("shows that it is for %s", async (prizeType, shown, hidden) => {
    render(<CollectionCard collectionIn={makeCollection({ prizeType })} onDeleted={jest.fn()} />);
    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(screen.queryByText(hidden)).not.toBeInTheDocument();
    expect(screen.queryByText("Certified")).not.toBeInTheDocument();
  });

  it("shows when its draw is certified, even to read-only viewers", async () => {
    render(
      <CollectionCard
        collectionIn={makeCollection({ draws: [{ certifiedAt: "2026-05-01T13:00:00Z" }] })}
        onDeleted={jest.fn()}
      />
    );
    expect(await screen.findByText("Certified")).toBeInTheDocument();
  });
});

describe("CollectionCard — routing", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
  });

  it("links read-only viewers to the public collection route", async () => {
    mockPermissions({ superAdmin: false });
    render(<CollectionCard collectionIn={makeCollection({ id: 9 })} onDeleted={jest.fn()} />);
    await screen.findByText("Strategy Games");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/dashboard/collection/9");
  });

  it("links editors to the org-scoped collection route", async () => {
    mockPermissions({ superAdmin: true });
    render(
      <CollectionCard collectionIn={makeCollection({ id: 9, organizationId: 7 })} onDeleted={jest.fn()} />
    );
    await screen.findByText("Strategy Games");
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/dashboard/organization/7/collection/9"
    );
  });
});

describe("CollectionCard — admin actions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("offers the edit button to editors of a non-archived collection", async () => {
    render(<CollectionCard collectionIn={makeCollection()} onDeleted={jest.fn()} />);
    expect(await screen.findByRole("button", { name: "Edit Strategy Games" })).toBeInTheDocument();
  });

  it("only allows deletion of an empty collection", async () => {
    const { rerender } = render(
      <CollectionCard
        collectionIn={makeCollection({ _count: { copies: 3, conventions: 0 } })}
        onDeleted={jest.fn()}
      />
    );
    await screen.findByText("Strategy Games");
    expect(screen.queryByRole("button", { name: /^Delete/ })).not.toBeInTheDocument();

    rerender(
      <CollectionCard
        collectionIn={makeCollection({ _count: { copies: 0, conventions: 0 } })}
        onDeleted={jest.fn()}
      />
    );
    expect(await screen.findByRole("button", { name: "Delete Strategy Games" })).toBeInTheDocument();
  });

  it("deletes a collection after confirmation and notifies the parent", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    const onDeleted = jest.fn();

    render(<CollectionCard collectionIn={makeCollection({ id: 9 })} onDeleted={onDeleted} />);
    await userEvent.click(await screen.findByRole("button", { name: "Delete Strategy Games" }));

    expect(fetchMock).toHaveBeenCalledWith("DELETE", "/collection/9", {}, "tok");
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    confirmSpy.mockRestore();
  });

  it("detaches a collection from its convention when a conventionId is given", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
    const onDeleted = jest.fn();

    render(
      <CollectionCard
        collectionIn={makeCollection({ id: 9 })}
        conventionId={4}
        onDeleted={onDeleted}
      />
    );
    await userEvent.click(await screen.findByRole("button", { name: "Detach Strategy Games" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "DELETE",
      "/con/4/conventionCollection/9",
      {},
      "tok"
    );
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    confirmSpy.mockRestore();
  });
});

describe("CollectionCard — failed or cancelled actions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    jest.clearAllMocks();
    mockPermissions({ superAdmin: true });
  });

  afterEach(() => jest.restoreAllMocks());

  async function press(action: string, confirmed = true) {
    jest.spyOn(window, "confirm").mockReturnValue(confirmed);
    const onDeleted = jest.fn();
    render(
      <CollectionCard collectionIn={makeCollection()} conventionId={4} onDeleted={onDeleted} />
    );
    await userEvent.click(
      await screen.findByRole("button", { name: `${action} Strategy Games` })
    );
    return onDeleted;
  }

  it.each([
    ["Delete", toastDeleteError],
    ["Detach", toastDetachError],
  ])("%s: reports a rejection and keeps the card", async (action, toastError) => {
    const response = { ok: false, status: 403 };
    fetchMock.mockResolvedValue(response);
    const onDeleted = await press(action);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(response));
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it.each([
    ["Delete", toastDeleteNetworkError],
    ["Detach", toastDetachNetworkError],
  ])("%s: reports a network failure and keeps the card", async (action, toastError) => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const onDeleted = await press(action);
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it.each(["Delete", "Detach"])("%s: does nothing unless confirmed", async (action) => {
    const onDeleted = await press(action, false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});

describe("CollectionCard — who can edit", () => {
  function mockRoles(
    orgs: { organizationId: number; admin: boolean }[],
    cons: { conventionId: number; admin: boolean }[] = [],
    user: { superAdmin: boolean } | null = { superAdmin: false }
  ) {
    usePermissionsMock.mockReturnValue({
      permissions: {
        user: { data: user },
        organizations: { data: orgs },
        conventions: { data: cons },
      },
      isLoading: false,
      isError: {},
    });
  }

  const collection = makeCollection({ conventions: [{ conventionId: 4 }] as never });
  const canEdit = () => screen.queryByRole("button", { name: /^Edit/ }) !== null;

  it.each([
    ["an admin of its organization", [{ organizationId: 7, admin: true }], [], true],
    ["an admin of a convention using it", [], [{ conventionId: 4, admin: true }], true],
    [
      "a non-admin of both",
      [{ organizationId: 7, admin: false }],
      [{ conventionId: 4, admin: false }],
      false,
    ],
    [
      "an admin of others",
      [{ organizationId: 8, admin: true }],
      [{ conventionId: 5, admin: true }],
      false,
    ],
  ])("%s", async (_who, orgs, cons, expected) => {
    mockRoles(orgs, cons);
    render(<CollectionCard collectionIn={collection} onDeleted={jest.fn()} />);
    await screen.findByText("Strategy Games");
    expect(canEdit()).toBe(expected);
  });

  it("is read-only without a loaded permission record", async () => {
    mockRoles([{ organizationId: 7, admin: true }], [], null);
    render(<CollectionCard collectionIn={collection} onDeleted={jest.fn()} />);
    await screen.findByText("Strategy Games");
    expect(canEdit()).toBe(false);
  });

  it.each([true, false])("goes by the parent's readOnly=%s over its own", async (readOnly) => {
    // The opposite of what the parent says.
    mockRoles([], [], { superAdmin: readOnly });
    render(<CollectionCard collectionIn={collection} readOnly={readOnly} onDeleted={jest.fn()} />);
    await screen.findByText("Strategy Games");
    expect(canEdit()).toBe(!readOnly);
    expect(usePermissionsMock).toHaveBeenCalledWith({ enabled: false });
  });

  it("holds back its contents while permissions load", () => {
    usePermissionsMock.mockReturnValue({ permissions: {}, isLoading: true, isError: {} });
    render(<CollectionCard collectionIn={collection} onDeleted={jest.fn()} />);
    expect(screen.queryByText("Strategy Games")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("CollectionCard — refresh after an edit", () => {
  it("re-fetches the collection when the edit modal closes", async () => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
    // An id of its own, as SWR's cache outlives a test.
    fetchMock.mockResolvedValue({
      json: async () => makeCollection({ id: 77, name: "Renamed Games" }),
    });
    render(<CollectionCard collectionIn={makeCollection({ id: 77 })} onDeleted={jest.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Edit Strategy Games" }));
    await userEvent.click(await screen.findByText("close edit"));

    expect(await screen.findByText("Renamed Games")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("GET", "/collection/77", null, "tok");
    expect(screen.queryByText("close edit")).not.toBeInTheDocument();
  });
});
