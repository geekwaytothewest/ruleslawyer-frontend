import { render, screen } from "@testing-library/react";
import { cookies } from "next/headers";
import DashboardLayout from "@/app/dashboard/layout";
import { useLegacyUrls } from "@/components/convention/legacy-urls-context";
import { SIDEBAR_STORAGE_KEY } from "@/utilities/constants";

jest.mock("next/headers", () => ({ cookies: jest.fn() }));
jest.mock("@auth0/nextjs-auth0", () => ({
  Auth0Provider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/components/ui/sidebar", () => ({
  __esModule: true,
  default: ({ initialCollapsed }: { initialCollapsed: boolean }) => (
    <nav>{initialCollapsed ? "collapsed" : "expanded"}</nav>
  ),
}));

function LegacyUrls() {
  return <output>{JSON.stringify(useLegacyUrls())}</output>;
}

async function renderLayout(sidebarCookie?: string) {
  (cookies as jest.Mock).mockResolvedValue({
    get: (name: string) =>
      name === SIDEBAR_STORAGE_KEY && sidebarCookie !== undefined
        ? { value: sidebarCookie }
        : undefined,
  });
  render(await DashboardLayout({ children: <LegacyUrls /> }));
}

describe("dashboard layout", () => {
  const env = process.env;
  beforeEach(() => {
    process.env = { ...env };
    delete process.env.LEGACY_ADMIN_URL;
    delete process.env.LEGACY_LIBRARIAN_URL;
    delete process.env.LEGACY_PLAY_PRIZE_ENTRY_URL;
  });
  afterEach(() => {
    process.env = env;
  });

  it.each([
    ["true", "collapsed"],
    ["false", "expanded"],
    [undefined, "expanded"],
  ])("starts the sidebar as last left (cookie %s: %s)", async (cookie, state) => {
    await renderLayout(cookie);
    expect(screen.getByRole("navigation")).toHaveTextContent(state);
  });

  it("hands the legacy app URLs from the environment to the page", async () => {
    process.env.LEGACY_ADMIN_URL = "https://admin.test";
    process.env.LEGACY_LIBRARIAN_URL = "https://librarian.test";
    process.env.LEGACY_PLAY_PRIZE_ENTRY_URL = "https://plays.test";
    await renderLayout();

    expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({
      adminUrl: "https://admin.test",
      librarianUrl: "https://librarian.test",
      playPrizeEntryUrl: "https://plays.test",
    });
  });

  it("leaves unset legacy URLs blank", async () => {
    await renderLayout();
    expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({
      adminUrl: "",
      librarianUrl: "",
      playPrizeEntryUrl: "",
    });
  });
});
