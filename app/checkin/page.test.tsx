import { render, screen } from "@testing-library/react";
import CheckinPage from "@/app/checkin/page";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";

jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
jest.mock("@/utilities/backendFetch", () => jest.fn());
jest.mock("@auth0/nextjs-auth0", () => ({
  Auth0Provider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock("@/components/ui/profile", () => ({
  __esModule: true,
  default: ({ returnTo }: { returnTo?: string }) => (
    <div data-testid="profile" data-return-to={returnTo} />
  ),
}));
jest.mock("@/components/registration/checkin-form", () => ({
  __esModule: true,
  default: ({ conventionId }: { conventionId: number }) => (
    <div data-testid="form">{conventionId}</div>
  ),
}));

const getSession = auth0.getSession as jest.Mock;
const fetchMock = backendFetch as jest.Mock;

const DAY = 24 * 60 * 60 * 1000;
const con = (id: number, overrides = {}) => ({
  id,
  organizationId: 1,
  name: `Con ${id}`,
  cancelled: false,
  startDate: new Date(Date.now() - DAY).toISOString(),
  endDate: new Date(Date.now() + DAY).toISOString(),
  ...overrides,
});

function serve(conventions: unknown[], permissions = {}) {
  const bodies: Record<string, unknown> = {
    "/con": conventions,
    "/permissions/me": { user: {}, organizations: [], conventions: [], ...permissions },
  };
  fetchMock.mockImplementation(async (_method: string, url: string) => ({
    ok: true,
    json: async () => bodies[url],
  }));
}

const orgKiosk = { organizations: [{ organizationId: 1, kiosk: true }] };

async function renderPage(conParam?: string) {
  render(await CheckinPage({ searchParams: Promise.resolve({ con: conParam }) }));
}

describe("Check-in page", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getSession.mockResolvedValue({ user: { email: "kiosk@test.dev" } });
  });

  it("asks for a sign-in, returning here, when signed out", async () => {
    getSession.mockResolvedValue(null);
    await renderPage();

    expect(screen.getByTestId("profile")).toHaveAttribute("data-return-to", "/checkin");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["convention kiosk", { conventions: [{ conventionId: 3, kiosk: true }] }],
    ["convention admin", { conventions: [{ conventionId: 3, admin: true }] }],
    ["organization kiosk", orgKiosk],
    ["organization admin", { organizations: [{ organizationId: 1, admin: true }] }],
    ["super admin", { user: { superAdmin: true } }],
  ])("shows the form to a %s", async (_label, permissions) => {
    serve([con(3)], permissions);
    await renderPage();

    expect(screen.getByTestId("form")).toHaveTextContent("3");
    expect(screen.getByRole("heading", { name: "Con 3" })).toBeInTheDocument();
  });

  it.each([
    ["an attendee", [con(3)], { conventions: [{ conventionId: 3, attendee: true }] }],
    ["a kiosk of another convention", [con(3)], { conventions: [{ conventionId: 4, kiosk: true }] }],
    ["a convention that is over", [con(3, { endDate: new Date(Date.now() - 1000).toISOString() })], orgKiosk],
    ["a convention that hasn't started", [con(3, { startDate: new Date(Date.now() + 60_000).toISOString() })], orgKiosk],
    ["a cancelled convention", [con(3, { cancelled: true })], orgKiosk],
  ])("doesn't show the form for %s", async (_label, conventions, permissions) => {
    serve(conventions, permissions);
    await renderPage();

    expect(screen.queryByTestId("form")).not.toBeInTheDocument();
    expect(screen.getByText(/isn't a check-in kiosk/)).toBeInTheDocument();
  });

  it.each([undefined, "99"])("asks which convention when ?con=%s doesn't settle it", async (param) => {
    serve([con(3), con(4)], orgKiosk);
    await renderPage(param);

    expect(screen.queryByTestId("form")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Con 4" })).toHaveAttribute("href", "/checkin?con=4");
  });

  it("picks the running convention over past and upcoming ones", async () => {
    serve(
      [
        con(5, { startDate: new Date(Date.now() + DAY).toISOString() }),
        con(4),
        con(3, { endDate: new Date(Date.now() - DAY).toISOString() }),
      ],
      orgKiosk
    );
    await renderPage();

    expect(screen.getByTestId("form")).toHaveTextContent("4");
  });

  it("uses the convention in ?con", async () => {
    serve([con(3), con(4)], orgKiosk);
    await renderPage("4");

    expect(screen.getByTestId("form")).toHaveTextContent("4");
  });

  it("says so when the conventions can't be loaded", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await renderPage();

    expect(screen.getByText(/couldn't be loaded/)).toBeInTheDocument();
  });
});
