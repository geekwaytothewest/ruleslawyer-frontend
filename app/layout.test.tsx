import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "@heroui/react";
import { createRoot, type Root } from "react-dom/client";
import { Link } from "react-aria-components";
import RootLayout from "@/app/layout";

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/dashboard",
}));
jest.mock("next/font/google", () => ({ Inter: () => ({ className: "inter" }) }));

// The layout renders <html>, which can only be the document's root.
describe("root layout", () => {
  let root: Root;
  beforeEach(async () => {
    push.mockReset();
    root = createRoot(document);
    await act(async () =>
      root.render(
        <RootLayout>
          <Link href="/dashboard/plays">Your plays</Link>
        </RootLayout>
      )
    );
  });
  afterEach(() => act(async () => root.unmount()));

  it("shows the page above the footer links", () => {
    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(screen.getByRole("link", { name: "Your plays" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy"
    );
    expect(screen.getByRole("link", { name: "Powered by BGG" })).toHaveAttribute(
      "href",
      "https://boardgamegeek.com"
    );
  });

  it("sends component links through the Next router, without a page load", async () => {
    await userEvent.click(screen.getByRole("link", { name: "Your plays" }));
    expect(push.mock.calls[0][0]).toBe("/dashboard/plays");
  });

  it("shows toasts", async () => {
    // The toast measures itself; jsdom has no ResizeObserver.
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    act(() => {
      toast("Unable to save");
    });
    expect(await screen.findByText("Unable to save")).toBeInTheDocument();
  });
});
