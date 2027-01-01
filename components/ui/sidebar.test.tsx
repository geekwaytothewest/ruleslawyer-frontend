import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useUser } from "@auth0/nextjs-auth0";
import { usePathname } from "next/navigation";
import SideBar from "@/components/ui/sidebar";
import usePermissions from "@/utilities/swr/usePermissions";

jest.mock("@/utilities/swr/usePermissions");
// @auth0/nextjs-auth0 is auto-mocked via <rootDir>/__mocks__ (its package ships
// only an ESM export condition jest's CJS resolver can't load).
jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

const usePermissionsMock = usePermissions as jest.Mock;
const useUserMock = useUser as jest.Mock;
const usePathnameMock = usePathname as jest.Mock;

interface OrgEntry {
  organizationId: number;
  admin: boolean;
  readOnly?: boolean;
  geekGuide?: boolean;
  librarian?: boolean;
  kiosk?: boolean;
  organization: { name: string };
}

function mockPermissions(opts: {
  isLoading?: boolean;
  superAdmin?: boolean;
  username?: string | null;
  organizations?: OrgEntry[];
  conventions?: { librarian?: boolean; kiosk?: boolean; convention: { organizationId: number } }[];
  hasBadges?: boolean;
} = {}) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: { superAdmin: opts.superAdmin ?? false, username: opts.username ?? null } },
      organizations: { data: opts.organizations ?? [] },
      conventions: { data: opts.conventions ?? [] },
      hasBadges: opts.hasBadges,
    },
    isLoading: opts.isLoading ?? false,
  });
}

const singleOrg: OrgEntry[] = [
  { organizationId: 7, admin: true, organization: { name: "GeekWay" } },
];

describe("SideBar", () => {
  beforeEach(() => {
    usePermissionsMock.mockReset();
    useUserMock.mockReset();
    usePathnameMock.mockReset();
    usePathnameMock.mockReturnValue("/dashboard/organizations");
    useUserMock.mockReturnValue({ user: { name: "Mattie", picture: "" } });
  });

  it("shows a loading spinner while permissions resolve", () => {
    mockPermissions({ isLoading: true });
    render(<SideBar />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("links everyone to their badges, plays and prizes", () => {
    usePathnameMock.mockReturnValue("/dashboard/prizes");
    mockPermissions();
    render(<SideBar />);
    for (const [name, href] of [
      ["Your Badges", "/dashboard/badges"],
      ["Your Plays", "/dashboard/plays"],
      ["Your Prizes", "/dashboard/prizes"],
    ]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    // Only the page being viewed is highlighted.
    const isCurrent = (name: string) =>
      screen.getByRole("link", { name }).firstElementChild!.classList.contains("bg-transparent");
    expect(isCurrent("Your Prizes")).toBe(true);
    expect(isCurrent("Your Plays")).toBe(false);
  });

  describe("badge tabs", () => {
    const orgLibrarian = {
      organizations: [
        { organizationId: 7, admin: false, librarian: true, organization: { name: "GeekWay" } },
      ],
    };
    const conLibrarian = {
      conventions: [{ librarian: true, convention: { organizationId: 7 } }],
    };
    const orgKiosk = {
      organizations: [
        { organizationId: 7, admin: false, kiosk: true, organization: { name: "GeekWay" } },
      ],
    };
    const conKiosk = {
      conventions: [{ kiosk: true, convention: { organizationId: 7 } }],
    };
    const badgeTabs = () =>
      ["Your Badges", "Your Plays", "Your Prizes"].filter((name) =>
        screen.queryByRole("link", { name })
      );

    it.each([
      ["organization librarians", orgLibrarian],
      ["convention librarians", conLibrarian],
      ["organization kiosks", orgKiosk],
      ["convention kiosks", conKiosk],
    ])("are hidden from %s without a badge", (_label, permissions) => {
      mockPermissions({ ...permissions, hasBadges: false });
      render(<SideBar />);
      expect(badgeTabs()).toEqual([]);
    });

    it.each([
      ["a librarian with a badge", { ...orgLibrarian, hasBadges: true }],
      ["a librarian when the backend doesn't say", orgLibrarian],
      ["a kiosk with a badge", { ...orgKiosk, hasBadges: true }],
      ["a kiosk when the backend doesn't say", orgKiosk],
      ["an attendee without a badge yet", { hasBadges: false }],
      ["an admin without a badge", { organizations: singleOrg, hasBadges: false }],
    ])("are shown to %s", (_label, permissions) => {
      mockPermissions(permissions);
      render(<SideBar />);
      expect(badgeTabs()).toHaveLength(3);
    });
  });

  it("shows the single-org nav (org/conventions/games/collections) for a member of one org", () => {
    mockPermissions({ organizations: singleOrg });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "GeekWay" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Conventions" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Games" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Collections" })).toBeInTheDocument();
    // The org link points at that org's dashboard route.
    expect(screen.getByRole("link", { name: "GeekWay" })).toHaveAttribute(
      "href",
      "/dashboard/organization/7"
    );
  });

  const highlighted = () =>
    screen
      .getAllByRole("link")
      .filter((link) => link.firstElementChild!.classList.contains("bg-transparent"))
      .map((link) => link.getAttribute("aria-label"));

  it.each([
    ["Collections", "/dashboard/collection/16"],
    ["Collections", "/dashboard/organization/7/collections"],
    ["Collections", "/dashboard/organization/7/collection/16"],
    ["Conventions", "/dashboard/convention/5/librarian"],
    ["Conventions", "/dashboard/organization/7/conventions"],
  ])("highlights only the %s tab on %s", (tab, pathname) => {
    usePathnameMock.mockReturnValue(pathname);
    mockPermissions({
      organizations: singleOrg,
      conventions: [{ convention: { organizationId: 7 } }],
    });
    render(<SideBar />);
    expect(highlighted()).toEqual([tab]);
  });

  it.each([
    ["has one organization but conventions in others", { organizations: singleOrg }],
    ["has no organization", {}],
    ["is a super admin", { organizations: singleOrg, superAdmin: true }],
  ])("highlights only All Conventions on the librarian kiosk when the user %s", (_label, permissions) => {
    usePathnameMock.mockReturnValue("/dashboard/convention/5/librarian");
    mockPermissions({
      ...permissions,
      conventions: [
        { convention: { organizationId: 7 } },
        { convention: { organizationId: 9 } },
      ],
    });
    render(<SideBar />);
    expect(highlighted()).toEqual(["All Conventions"]);
  });

  it.each([true, false])("isn't on the Play and Win kiosk (loading: %s)", (isLoading) => {
    usePathnameMock.mockReturnValue("/dashboard/convention/5/playandwin");
    mockPermissions({ organizations: singleOrg, isLoading });
    const { container } = render(<SideBar />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the 'Organizations' link to a super admin", () => {
    mockPermissions({ superAdmin: true });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "Organizations" })).toBeInTheDocument();
    // Super admins also get the global "All Conventions" link.
    expect(screen.getByRole("link", { name: "All Conventions" })).toBeInTheDocument();
  });

  it("shows the 'Organizations' link when a user has admin/readOnly/librarian in more than one org", () => {
    mockPermissions({
      organizations: [
        { organizationId: 7, admin: true, organization: { name: "GeekWay" } },
        { organizationId: 8, admin: false, readOnly: true, organization: { name: "OtherCon" } },
      ],
    });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "Organizations" })).toBeInTheDocument();
    // Multi-org users don't get the single-org named link.
    expect(screen.queryByRole("link", { name: "GeekWay" })).not.toBeInTheDocument();
  });

  it("shows the single-org link when only one of several orgs grants admin/readOnly/librarian", () => {
    mockPermissions({
      organizations: [
        { organizationId: 7, admin: true, organization: { name: "GeekWay" } },
        { organizationId: 8, admin: false, organization: { name: "OtherCon" } },
      ],
    });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "GeekWay" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Organizations" })).not.toBeInTheDocument();
  });

  it("counts librarians, but not geek guides, as organization staff", () => {
    mockPermissions({
      organizations: [
        { organizationId: 7, admin: false, librarian: true, organization: { name: "GeekWay" } },
        { organizationId: 8, admin: false, geekGuide: true, organization: { name: "OtherCon" } },
      ],
    });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "GeekWay" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Organizations" })).not.toBeInTheDocument();
  });

  it("shows 'All Conventions' when conventions span more than one organization", () => {
    mockPermissions({
      organizations: singleOrg,
      conventions: [
        { convention: { organizationId: 7 } },
        { convention: { organizationId: 9 } },
      ],
    });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "All Conventions" })).toBeInTheDocument();
  });

  it("renders the signed-in user's name and a sign-out control", () => {
    mockPermissions({ organizations: singleOrg });
    render(<SideBar />);
    expect(screen.getByText("Mattie")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeInTheDocument();
  });

  describe("signed-in user", () => {
    // The username comes from the backend's user: Auth0's session drops it.
    beforeEach(() => mockPermissions({ organizations: singleOrg, username: "meeple42" }));

    it("shows the username as well as the name, without literal markup", () => {
      const { container } = render(<SideBar />);
      expect(container).toHaveTextContent("Mattie");
      expect(container).toHaveTextContent("meeple42");
      expect(container).not.toHaveTextContent("<br/>");
    });

    it.each([
      ["has no username", { name: "Mattie" }, null],
      ["has no name", {}, "meeple42"],
      ["isn't loaded yet", undefined, null],
    ])("doesn't print a missing value when the user %s", (_case, user, username) => {
      useUserMock.mockReturnValue({ user });
      mockPermissions({ organizations: singleOrg, username });
      const { container } = render(<SideBar />);
      expect(container).not.toHaveTextContent(/undefined|null/);
    });

    it("hides the name and username when collapsed, but keeps the picture", () => {
      useUserMock.mockReturnValue({
        user: { name: "Mattie", picture: "/me.png" },
      });
      const { container } = render(<SideBar initialCollapsed />);
      expect(container).not.toHaveTextContent("Mattie");
      expect(container).not.toHaveTextContent("meeple42");
      expect(screen.getByRole("img", { name: "Profile Picture" })).toBeInTheDocument();
    });

    it("leaves the picture out when there isn't one", () => {
      render(<SideBar />);
      expect(screen.queryByRole("img", { name: "Profile Picture" })).not.toBeInTheDocument();
    });
  });

  it.each([
    ["an attendee with conventions but no organization", [], [{ convention: { organizationId: 7 } }]],
    [
      "a kiosk account",
      [{ organizationId: 7, admin: false, kiosk: true, organization: { name: "GeekWay" } }],
      [],
    ],
  ])("shows 'All Conventions', but no organization tabs, to %s", (_case, organizations, conventions) => {
    mockPermissions({ organizations, conventions });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "All Conventions" })).toHaveAttribute(
      "href",
      "/dashboard/conventions"
    );
    for (const name of ["Organizations", "GeekWay", "Conventions", "Games", "Collections"]) {
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    }
  });

  it("hides 'All Conventions' when every convention belongs to the user's one organization", () => {
    mockPermissions({
      organizations: singleOrg,
      conventions: [{ convention: { organizationId: 7 } }, { convention: { organizationId: 7 } }],
    });
    render(<SideBar />);
    expect(screen.queryByRole("link", { name: "All Conventions" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Conventions" })).toHaveTextContent(/^Conventions$/);
  });

  it("names the organization on its Conventions tab when there are others' conventions too", () => {
    mockPermissions({
      organizations: singleOrg,
      conventions: [{ convention: { organizationId: 7 } }, { convention: { organizationId: 9 } }],
    });
    render(<SideBar />);
    expect(screen.getByRole("link", { name: "Conventions" })).toHaveTextContent("GeekWay Conventions");
  });

  it("expands again from collapsed, and remembers it", async () => {
    mockPermissions({ organizations: singleOrg });
    render(<SideBar initialCollapsed />);
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
    expect(document.cookie).toContain("sidebar-collapsed=false");
  });

  it("toggles the collapse state, flipping the toggle button's label", async () => {
    mockPermissions({ organizations: singleOrg });
    render(<SideBar />);

    const collapseBtn = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(collapseBtn).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(collapseBtn);

    const expandBtn = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");
    // The collapse toggle persists state via a cookie.
    expect(document.cookie).toContain("sidebar-collapsed=true");
  });

  describe("on a phone", () => {
    beforeEach(() => {
      window.matchMedia = jest.fn().mockReturnValue({
        matches: true,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      });
      mockPermissions({ organizations: singleOrg });
      document.cookie = "sidebar-collapsed=; max-age=0; path=/";
    });
    afterEach(() => {
      delete (window as Partial<Window>).matchMedia;
    });

    const open = async () => {
      render(<SideBar />);
      await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
      expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
    };
    const expectClosed = () =>
      expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();

    it("starts closed, and doesn't remember being opened", async () => {
      await open();
      expect(document.cookie).not.toContain("sidebar-collapsed");
    });

    it("closes on a tap outside", async () => {
      await open();
      await userEvent.click(screen.getByTestId("sidebar-backdrop"));
      expectClosed();
      expect(screen.queryByTestId("sidebar-backdrop")).not.toBeInTheDocument();
    });

    it("closes on Escape", async () => {
      await open();
      await userEvent.keyboard("{Escape}");
      expectClosed();
    });

    it("closes when a link is followed", async () => {
      await open();
      const link = screen.getByRole("link", { name: "Your Plays" });
      link.addEventListener("click", (e) => e.preventDefault());
      await userEvent.click(link);
      expectClosed();
    });
  });

  it("respects the initialCollapsed prop", () => {
    mockPermissions({ organizations: singleOrg });
    render(<SideBar initialCollapsed />);
    expect(
      screen.getByRole("button", { name: "Expand sidebar" })
    ).toHaveAttribute("aria-expanded", "false");
  });

  describe("organization tab highlighting", () => {
    const twoOrgs: OrgEntry[] = [
      ...singleOrg,
      { organizationId: 8, admin: true, organization: { name: "OtherCon" } },
    ];
    // The page's own tab has no fill; every other tab is filled in.
    const highlighted = () =>
      screen
        .getAllByRole("link")
        .filter((link) => !link.firstElementChild!.classList.contains("bg-gwgreen"))
        .map((link) => link.getAttribute("aria-label"));

    it.each([
      // superAdmin, organizations, path, the highlighted tab
      [true, [], "/dashboard/badges", "Your Badges"],
      [true, [], "/dashboard/organizations", "Organizations"],
      [true, singleOrg, "/dashboard/badges", "Your Badges"],
      [true, singleOrg, "/dashboard/organizations", "Organizations"],
      [true, singleOrg, "/dashboard/organization/7", "GeekWay"],
      [true, singleOrg, "/dashboard/organization/7/games", "GeekWay"],
      [true, twoOrgs, "/dashboard/badges", "Your Badges"],
      [true, twoOrgs, "/dashboard/organizations", "Organizations"],
      [true, twoOrgs, "/dashboard/organization/7/games", "Organizations"],
      [false, twoOrgs, "/dashboard/organization/7", "Organizations"],
      [false, singleOrg, "/dashboard/organization/7", "GeekWay"],
      [false, singleOrg, "/dashboard/organization/7/users", "GeekWay"],
      [false, singleOrg, "/dashboard/organization/7/games", "Games"],
      [false, singleOrg, "/dashboard/organization/7/conventions", "Conventions"],
      [false, singleOrg, "/dashboard/organization/7/collection/3", "Collections"],
    ])("superAdmin %s with %j on %s: only %s", (superAdmin, organizations, path, tab) => {
      usePathnameMock.mockReturnValue(path);
      mockPermissions({ superAdmin, organizations });
      render(<SideBar />);
      expect(highlighted()).toEqual([tab]);
    });
  });
});
