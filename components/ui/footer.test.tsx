import { render, screen } from "@testing-library/react";
import Footer from "@/components/ui/footer";

const usePathnameMock = jest.fn();
jest.mock("next/navigation", () => ({ usePathname: () => usePathnameMock() }));

const text = () => screen.getByRole("contentinfo").textContent;

describe("Footer", () => {
  it.each(["/", "/dashboard/convention/5", "/dashboard/convention/5/checkin", "/privacy"])(
    "links out on %s",
    (pathname) => {
      usePathnameMock.mockReturnValue(pathname);
      render(<Footer />);
      expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
        "https://geekway.com",
        "https://ruleslawyer.net",
        "/privacy",
        "https://boardgamegeek.com",
      ]);
    }
  );

  it.each(["/checkin", "/dashboard/convention/5/playandwin"])(
    "shows the same footer without links on %s",
    (pathname) => {
      usePathnameMock.mockReturnValue("/");
      const { unmount } = render(<Footer />);
      const linked = text();
      unmount();

      usePathnameMock.mockReturnValue(pathname);
      render(<Footer />);
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(text()).toBe(linked);
      expect(screen.getByRole("img", { name: "Powered by BGG" })).toBeInTheDocument();
    }
  );
});
