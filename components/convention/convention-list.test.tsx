import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConventionList from "@/components/convention/convention-list";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import { preloadConvention } from "@/utilities/swr/useConvention";
import type { Convention } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
// ConventionInfo fetches its own data; the list only cares about which item is open.
jest.mock("@/components/convention/convention-info", () => ({
  __esModule: true,
  default: ({ onEditClose }: { onEditClose?: () => void }) => (
    <button onClick={onEditClose}>close edit</button>
  ),
}));
jest.mock("@/components/convention/convention-modal", () => ({ __esModule: true, default: () => null }));
jest.mock("@/utilities/swr/useConvention", () => ({ preloadConvention: jest.fn() }));

const usePermissionsMock = usePermissions as jest.Mock;

function mockPermissions(
  opts: { superAdmin?: boolean; orgs?: { organizationId: number; admin: boolean }[] } = {}
) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: { superAdmin: opts.superAdmin ?? false } },
      organizations: { data: opts.orgs ?? [] },
      conventions: { data: [] },
    },
    isLoading: false,
    isError: {},
  });
}

const DAY = 24 * 60 * 60 * 1000;
function isoOffset(days: number): string {
  return new Date(Date.now() + days * DAY).toISOString();
}

function makeConvention(over: { id: number; name: string; start: number; end: number }): Convention {
  return {
    id: over.id,
    name: over.name,
    theme: "Theme",
    startDate: isoOffset(over.start),
    endDate: isoOffset(over.end),
  } as Convention;
}

// heroui renders each AccordionItem as a button carrying aria-expanded.
function expandedNames(): string[] {
  return screen
    .getAllByRole("button")
    .filter((b) => b.getAttribute("aria-expanded") === "true")
    .map((b) => b.textContent ?? "");
}

describe("ConventionList — active convention selection", () => {
  beforeEach(() => {
    usePermissionsMock.mockReset();
    mockPermissions();
  });

  it("opens the convention that is currently running", () => {
    const conventions = [
      makeConvention({ id: 1, name: "PastCon", start: -20, end: -19 }),
      makeConvention({ id: 2, name: "LiveCon", start: -1, end: 1 }),
      makeConvention({ id: 3, name: "FutureCon", start: 10, end: 11 }),
    ];
    render(<ConventionList conventionsIn={conventions} organizationId={7} />);

    expect(expandedNames().join()).toMatch(/LiveCon/);
  });

  it("falls back to a future convention when none are running", () => {
    const conventions = [
      makeConvention({ id: 1, name: "PastCon", start: -20, end: -19 }),
      makeConvention({ id: 2, name: "SoonCon", start: 5, end: 6 }),
    ];
    render(<ConventionList conventionsIn={conventions} organizationId={7} />);

    expect(expandedNames().join()).toMatch(/SoonCon/);
  });

  it("leaves every item collapsed when all conventions are in the past", () => {
    const conventions = [
      makeConvention({ id: 1, name: "OldCon", start: -20, end: -19 }),
      makeConvention({ id: 2, name: "OlderCon", start: -40, end: -39 }),
    ];
    render(<ConventionList conventionsIn={conventions} organizationId={7} />);

    expect(expandedNames()).toHaveLength(0);
  });
});

describe("ConventionList — create button", () => {
  beforeEach(() => usePermissionsMock.mockReset());

  it("hides the create button from read-only viewers", () => {
    mockPermissions({ superAdmin: false });
    render(<ConventionList conventionsIn={[]} organizationId={7} />);
    expect(screen.queryByRole("button", { name: "Create Convention" })).not.toBeInTheDocument();
  });

  it("shows the create button to super admins", () => {
    mockPermissions({ superAdmin: true });
    render(<ConventionList conventionsIn={[]} organizationId={7} />);
    expect(screen.getByRole("button", { name: "Create Convention" })).toBeInTheDocument();
  });

  it.each([
    ["an admin of the organization", { organizationId: 7, admin: true }, 7, 1],
    ["a non-admin of it", { organizationId: 7, admin: false }, 7, 0],
    ["an admin of another organization", { organizationId: 8, admin: true }, 7, 0],
    ["an admin, outside any organization", { organizationId: 7, admin: true }, undefined, 0],
  ])("goes by the organization role: %s", (_who, org, organizationId, count) => {
    mockPermissions({ orgs: [org] });
    render(<ConventionList conventionsIn={[]} organizationId={organizationId} />);
    expect(screen.queryAllByRole("button", { name: "Create Convention" })).toHaveLength(count);
  });
});

describe("ConventionList — refresh after an edit", () => {
  const fetchMock = frontendFetch as jest.Mock;

  it.each([
    [7, "/org/7/conventions"],
    [undefined, "/con"],
  ])("updates the accordion header (organizationId=%s)", async (organizationId, url) => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
    const con = { id: 2, start: -1, end: 1 };
    fetchMock.mockResolvedValue({
      json: async () => [makeConvention({ ...con, name: "RenamedCon" })],
    });
    const conventionsIn = [makeConvention({ ...con, name: "LiveCon" })];
    render(<ConventionList conventionsIn={conventionsIn} organizationId={organizationId} />);

    fireEvent.click(screen.getByText("close edit"));

    expect(await screen.findByText("RenamedCon")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("GET", url, null, "tok");
  });
});

describe("ConventionList — loading", () => {
  const fetchMock = frontendFetch as jest.Mock;
  const con = { id: 1, name: "OldCon", start: -20, end: -19 };

  beforeEach(() => {
    fetchMock.mockReset();
    mockPermissions();
  });

  it.each([
    [7, "/org/7/conventions"],
    [undefined, "/con"],
  ])("fetches its own list (organizationId=%s)", async (organizationId, url) => {
    fetchMock.mockResolvedValue({ json: async () => [makeConvention(con)] });
    render(<ConventionList organizationId={organizationId} />);

    expect(await screen.findByText("OldCon")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("GET", url, null, "tok");
  });

  it("keeps the current list when a refresh comes back as an error body", async () => {
    const json = jest.fn(async () => ({ statusCode: 500, message: "oops" }));
    fetchMock.mockResolvedValue({ json });
    render(
      <ConventionList
        conventionsIn={[makeConvention({ ...con, name: "LiveCon", start: -1, end: 1 })]}
      />
    );

    fireEvent.click(screen.getByText("close edit"));
    await waitFor(() => expect(json).toHaveBeenCalled());
    await act(async () => {});

    expect(screen.getByText("LiveCon")).toBeInTheDocument();
  });

  it.each(["hover", "focus"])("preloads a convention on %s", async (how) => {
    jest.mocked(preloadConvention).mockClear();
    render(<ConventionList conventionsIn={[makeConvention(con)]} />);
    expect(preloadConvention).not.toHaveBeenCalled();

    if (how === "hover") {
      await userEvent.hover(screen.getByRole("button", { name: /OldCon/ }));
    } else {
      await userEvent.tab();
    }
    expect(preloadConvention).toHaveBeenCalledWith(1, "tok");
  });
});
