import { render, screen, act, within } from "@testing-library/react";
import CheckOutCard from "@/components/checkout/checkout-card";
import type { CheckOutWithCopy } from "@/types/models";

function makeCheckOut(over: Partial<CheckOutWithCopy> = {}): CheckOutWithCopy {
  return {
    id: 1,
    attendeeId: 7,
    checkOut: "2026-04-10T15:00:00Z",
    checkIn: null,
    copyId: 3,
    submitted: false,
    copy: {
      id: 3,
      gameId: 42,
      game: { id: 42, name: "Azul", lastBGGSync: null },
    },
    ...over,
  } as unknown as CheckOutWithCopy;
}

describe("CheckOutCard", () => {
  afterEach(() => jest.useRealTimers());

  it("shows the game's name and cover thumbnail", () => {
    render(<CheckOutCard checkOut={makeCheckOut()} />);
    const card = screen.getByRole("article", { name: "Checkout of Azul" });
    expect(within(card).getByText("Azul")).toBeInTheDocument();
    expect(
      within(card).getByRole("img", { name: "Azul" }).getAttribute("src")
    ).toMatch(/\/game\/42\/cover$/);
  });

  it("shows the checkout and checkin times once the copy is back", () => {
    render(
      <CheckOutCard
        checkOut={makeCheckOut({ checkIn: "2026-04-10T17:00:00Z" })}
      />
    );
    expect(screen.getByText("Checked out")).toBeInTheDocument();
    expect(screen.getByText(/^Apr 10, 2026, 10:00\sAM$/)).toHaveAttribute(
      "datetime",
      "2026-04-10T15:00:00Z"
    );
    expect(screen.getByText("Checked in")).toBeInTheDocument();
    expect(screen.getByText(/^Apr 10, 2026, 12:00\sPM$/)).toHaveAttribute(
      "datetime",
      "2026-04-10T17:00:00Z"
    );
    expect(screen.queryByText("Out for")).not.toBeInTheDocument();
  });

  it("does not run a timer for a returned copy", () => {
    jest.useFakeTimers();
    render(
      <CheckOutCard
        checkOut={makeCheckOut({ checkIn: "2026-04-10T17:00:00Z" })}
      />
    );
    expect(jest.getTimerCount()).toBe(0);
  });

  it("shows how long a copy still out has been checked out, kept current", () => {
    jest.useFakeTimers({ now: new Date("2026-04-10T17:15:00Z") });
    render(<CheckOutCard checkOut={makeCheckOut({ checkIn: null })} />);

    expect(screen.getByText("Checked out")).toBeInTheDocument();
    expect(screen.queryByText("Checked in")).not.toBeInTheDocument();
    expect(screen.getByText("Out for")).toBeInTheDocument();
    expect(screen.getByText("2h 15m")).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(screen.getByText("2h 16m")).toBeInTheDocument();
  });

  it.each([
    ["1h 59m", "2026-04-10T16:59:00Z", "text-gwgreen", false],
    ["2h 0m", "2026-04-10T17:00:00Z", "text-yellow-400", true],
    ["3h 0m", "2026-04-10T18:00:00Z", "text-gwlightred", true],
  ])("marks a copy out for %s by color and icon", (time, now, color, hasIcon) => {
    jest.useFakeTimers({ now: new Date(now) });
    render(<CheckOutCard checkOut={makeCheckOut()} />);
    const value = screen.getByText(time);
    expect(value).toHaveClass(color);
    expect(value.querySelector("svg") !== null).toBe(hasIcon);
  });

  it("stops ticking when unmounted", () => {
    jest.useFakeTimers({ now: new Date("2026-04-10T17:15:00Z") });
    const { unmount } = render(<CheckOutCard checkOut={makeCheckOut()} />);
    expect(jest.getTimerCount()).toBe(1);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("falls back to a placeholder name and icon when no copy is linked", () => {
    render(<CheckOutCard checkOut={makeCheckOut({ copyId: null, copy: null })} />);
    expect(
      screen.getByRole("article", { name: "Checkout of [unknown game]" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows an Enter Play button linking to its play when given a play link", () => {
    render(
      <CheckOutCard
        checkOut={makeCheckOut({ checkIn: "2026-04-10T17:00:00Z" })}
        playHref="/dashboard/play/1"
      />
    );
    const card = screen.getByRole("article", { name: "Checkout of Azul" });
    const link = within(card).getByRole("link", { name: "Enter Play for Azul" });
    expect(link).toHaveAttribute("href", "/dashboard/play/1");
    expect(link).toHaveTextContent("Enter Play");
    // Styled as the primary button.
    expect(link).toHaveClass("button--primary");
  });

  it("has no Enter Play button without a play link", () => {
    render(<CheckOutCard checkOut={makeCheckOut()} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText("Enter Play")).not.toBeInTheDocument();
  });
});
