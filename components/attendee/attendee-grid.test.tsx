import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AttendeeGrid from "@/components/attendee/attendee-grid";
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
// AttendeeCard has its own suite; stub it so the grid is tested in isolation.
jest.mock("@/components/attendee/attendee-card", () => ({
  __esModule: true,
  default: ({ attendeeId }: { attendeeId: number }) => (
    <div data-testid="attendee-card">{attendeeId}</div>
  ),
}));

// Stand-in for the create modal: a button that closes it, as a save does.
jest.mock("@/components/attendee/attendee-modal", () => ({
  __esModule: true,
  default: ({ disclosure }: { disclosure: { isOpen: boolean; onClose: () => void } }) =>
    disclosure.isOpen ? <button onClick={disclosure.onClose}>close create</button> : null,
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

// The grid issues two GETs: /attendee/pronouns and /con/:id/attendees. Resolve
// pronouns to an empty list and the attendees request to the supplied envelope.
function mockResponse(body: {
  data?: { id: number }[];
  total?: number;
  totalPages?: number;
}) {
  fetchMock.mockImplementation((_method: string, url: string) => {
    if (url.includes("/attendee/pronouns")) {
      return Promise.resolve({ json: async () => [] });
    }
    return Promise.resolve({ json: async () => body });
  });
}

describe("AttendeeGrid", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions();
  });

  it("shows a loading indicator until the attendees request resolves", () => {
    // Pronouns resolve, but a never-resolving attendees fetch keeps the grid loading.
    fetchMock.mockImplementation((_method: string, url: string) => {
      if (url.includes("/attendee/pronouns")) {
        return Promise.resolve({ json: async () => [] });
      }
      return new Promise(() => {});
    });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
  });

  it("renders an AttendeeCard for each returned attendee", async () => {
    mockResponse({ data: [{ id: 1 }, { id: 2 }, { id: 3 }], total: 3, totalPages: 1 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);
    expect(await screen.findAllByTestId("attendee-card")).toHaveLength(3);
  });

  it("requests page one of the convention's attendees", async () => {
    mockResponse({ data: [], total: 0, totalPages: 1 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);
    await screen.findByPlaceholderText("Type a name or badge number");
    expect(fetchMock).toHaveBeenCalledWith(
      "GET",
      expect.stringContaining("/con/5/attendees?limit=50&page=1&filter="),
      null,
      "tok"
    );
  });

  it("re-fetches with the debounced filter when searching", async () => {
    mockResponse({ data: [], total: 0, totalPages: 1 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);

    await userEvent.type(await screen.findByPlaceholderText("Type a name or badge number"), "ada");

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        expect.stringContaining("filter=ada"),
        null,
        "tok"
      )
    );
  });

  it("renders pagination with the current page and Previous disabled on page one", async () => {
    mockResponse({ data: [{ id: 1 }], total: 120, totalPages: 3 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);

    // Pagination is rendered both above and below the grid.
    expect(await screen.findAllByText(/Page 1 of 3\s*\(120 attendees\)/)).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Previous" })[0]).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Next" })[0]).toBeEnabled();
  });

  it("navigates between pages with Next and Previous, re-fetching each time", async () => {
    mockResponse({ data: [{ id: 1 }], total: 120, totalPages: 3 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);

    await userEvent.click((await screen.findAllByRole("button", { name: "Next" }))[0]);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        expect.stringContaining("page=2"),
        null,
        "tok"
      )
    );

    await userEvent.click(screen.getAllByRole("button", { name: "Previous" })[0]);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        expect.stringContaining("page=1"),
        null,
        "tok"
      )
    );
  });

  it("omits pagination when there is only one page", async () => {
    mockResponse({ data: [{ id: 1 }], total: 1, totalPages: 1 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);
    await screen.findByTestId("attendee-card");
    expect(screen.queryByText(/Page 1 of/)).not.toBeInTheDocument();
  });

  it("uses a caller-supplied list without hitting the attendees endpoint", async () => {
    mockResponse({ data: [], total: 0, totalPages: 1 });
    render(
      <AttendeeGrid
        attendeesIn={[{ id: 9 }, { id: 10 }] as never}
        conventionId={5}
        organizationId={7}
      />
    );
    expect(await screen.findAllByTestId("attendee-card")).toHaveLength(2);
    expect(fetchMock).not.toHaveBeenCalledWith(
      "GET",
      expect.stringContaining("/con/5/attendees"),
      null,
      "tok"
    );
  });
});

describe("AttendeeGrid — refresh on modal close", () => {
  it("shows a newly created attendee when the create modal closes", async () => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
    mockResponse({ data: [{ id: 1 }], total: 1, totalPages: 1 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);
    await screen.findByTestId("attendee-card");

    await userEvent.click(screen.getByRole("button", { name: "Create Attendee Badge" }));
    mockResponse({ data: [{ id: 1 }, { id: 2 }], total: 2, totalPages: 1 });
    await userEvent.click(await screen.findByText("close create"));

    await waitFor(() => expect(screen.getAllByTestId("attendee-card")).toHaveLength(2));
  });
});

describe("AttendeeGrid — who can edit", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mockResponse({ data: [{ id: 1 }], total: 1, totalPages: 1 });
  });

  it.each([
    ["an admin of the convention", { cons: [{ conventionId: 5, admin: true }] }, true],
    ["an admin of its organization", { orgs: [{ organizationId: 7, admin: true }] }, true],
    ["a non-admin of the convention", { cons: [{ conventionId: 5, admin: false }] }, false],
    ["a non-admin of its organization", { orgs: [{ organizationId: 7, admin: false }] }, false],
    [
      "an admin of another convention and organization",
      {
        cons: [{ conventionId: 6, admin: true }],
        orgs: [{ organizationId: 8, admin: true }],
      },
      false,
    ],
  ])("%s: %j -> %s", async (_who, permissions, canEdit) => {
    mockPermissions(permissions);
    render(<AttendeeGrid conventionId={5} organizationId={7} />);
    await screen.findByTestId("attendee-card");

    expect(screen.queryAllByRole("button", { name: "Create Attendee Badge" })).toHaveLength(
      canEdit ? 1 : 0
    );
  });

  it("stays read-only without a convention, even for a convention admin", async () => {
    mockPermissions({ cons: [{ conventionId: 5, admin: true }] });
    render(<AttendeeGrid attendeesIn={[{ id: 1 }] as never} />);
    await screen.findByTestId("attendee-card");
    expect(
      screen.queryByRole("button", { name: "Create Attendee Badge" })
    ).not.toBeInTheDocument();
  });
});

describe("AttendeeGrid — page size", () => {
  it("re-fetches with the chosen number of results", async () => {
    fetchMock.mockReset();
    mockPermissions();
    mockResponse({ data: [{ id: 1 }], total: 1, totalPages: 1 });
    render(<AttendeeGrid conventionId={5} organizationId={7} />);

    await userEvent.click(await screen.findByRole("button", { name: /Max Results/ }));
    await userEvent.click(await screen.findByRole("option", { name: "100 Attendees" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "GET",
        "/con/5/attendees?limit=100&page=1&filter=",
        null,
        "tok"
      )
    );
    expect(await screen.findByTestId("attendee-card")).toBeInTheDocument();
  });
});

describe("AttendeeGrid — badge file export", () => {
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
  async function exportBadgeFile(
    response: () => Promise<unknown>,
    props: React.ComponentProps<typeof AttendeeGrid> = { conventionId: 5 }
  ) {
    fetchMock.mockReset();
    jest.mocked(toastSaveError).mockClear();
    jest.mocked(toastNetworkError).mockClear();
    mockPermissions({ superAdmin: true });
    fetchMock.mockImplementation((_method: string, url: string) => {
      if (url.includes("/exportBadgeFile")) return response();
      if (url.includes("/attendee/pronouns")) {
        return Promise.resolve({ json: async () => [] });
      }
      return Promise.resolve({ json: async () => ({ data: [{ id: 1 }], total: 1 }) });
    });
    render(<AttendeeGrid {...props} />);
    await userEvent.click(await screen.findByRole("button", { name: "Export Badge File" }));
  }

  it("downloads the convention's badge file", async () => {
    const saved = captureDownload();
    const blob = new Blob(["badge,name"]);
    await exportBadgeFile(async () => ({ ok: true, blob: async () => blob }));

    await waitFor(() =>
      expect(saved).toEqual([{ name: "badgeFile.csv", href: "blob:export", blob }])
    );
    expect(fetchMock).toHaveBeenCalledWith("GET", "/con/5/exportBadgeFile", null, "tok");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:export");
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("reports a refused export without downloading anything", async () => {
    const saved = captureDownload();
    const response = { ok: false, status: 403 };
    await exportBadgeFile(async () => response);

    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(response));
    await act(async () => {});
    expect(toastNetworkError).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it("reports a network failure", async () => {
    const saved = captureDownload();
    await exportBadgeFile(() => Promise.reject(new Error("offline")));

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    expect(saved).toEqual([]);
  });

  it("requests nothing without a convention", async () => {
    captureDownload();
    await exportBadgeFile(async () => ({ ok: true }), { attendeesIn: [{ id: 1 }] as never });
    expect(fetchMock).not.toHaveBeenCalledWith(
      "GET",
      expect.stringContaining("exportBadgeFile"),
      null,
      "tok"
    );
  });
});
