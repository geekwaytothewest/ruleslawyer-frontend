import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CheckOutsList, { CheckOutsLegend } from "@/components/librarian/checkouts-list";
import { LibrarianCheckOut } from "@/types/models";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const checkOut = (over: Partial<LibrarianCheckOut> = {}, age = HOUR): LibrarianCheckOut => ({
  id: 50,
  checkOut: new Date(Date.now() - age).toISOString(),
  checkIn: null,
  attendee: { id: 1, badgeName: "Ada", badgeNumber: "101" },
  copy: {
    id: 10,
    barcodeLabel: "42",
    game: { id: 7, name: "Azul", lastBGGSync: null },
    collection: { id: 2, name: "Main Library" },
  },
  ...over,
});

const list = (checkOuts?: LibrarianCheckOut[], hasError = false) => (
  <CheckOutsList title="Recent Checkouts" checkOuts={checkOuts} hasError={hasError} />
);
const header = () => screen.getByRole("button", { name: "Recent Checkouts" });

describe("CheckOutsList", () => {
  afterEach(() => jest.useRealTimers());

  describe("cover art", () => {
    it("asks for new art after a BoardGameGeek sync", () => {
      const synced = checkOut();
      synced.copy!.game.lastBGGSync = "2026-12-01T00:00:00.000Z";
      render(list([synced]));

      expect(screen.getByRole("img", { name: "Azul" }).getAttribute("src")).toMatch(
        /\/game\/7\/cover\?v=2026-12-01T00%3A00%3A00\.000Z$/
      );
    });

    it("shows a placeholder for a game without art", () => {
      render(list([checkOut()]));
      fireEvent.error(screen.getByRole("img", { name: "Azul" }));

      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(screen.getByRole("listitem").querySelector("svg")).toBeInTheDocument();
      expect(screen.getByText("Azul (42)")).toBeInTheDocument();
    });

    it("shows a placeholder for a checkout with no copy", () => {
      render(list([checkOut({ copy: null })]));

      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(screen.getByRole("listitem").querySelector("svg")).toBeInTheDocument();
      expect(screen.getByText("[unknown game]")).toBeInTheDocument();
    });
  });

  describe("collapsing", () => {
    it("works from the keyboard", async () => {
      render(list([checkOut()]));
      await userEvent.tab();
      expect(header()).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      expect(header()).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByRole("list")).not.toBeInTheDocument();

      await userEvent.keyboard(" ");
      expect(header()).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("list")).toBeInTheDocument();
    });

    it("stays collapsed when the list refreshes", async () => {
      const { rerender } = render(list([checkOut()]));
      await userEvent.click(header());

      rerender(list([checkOut({ id: 51 }), checkOut()]));
      expect(screen.queryByRole("list")).not.toBeInTheDocument();

      await userEvent.click(header());
      expect(screen.getAllByRole("listitem")).toHaveLength(2);
    });
  });

  it.each([
    ["under 3 hours", 3 * HOUR - MINUTE, "border-gwgreen"],
    ["3 hours", 3 * HOUR, "border-yellow-400"],
    ["under 5 hours", 5 * HOUR - MINUTE, "border-yellow-400"],
    ["5 hours", 5 * HOUR, "border-gwlightred"],
    ["over a day", 25 * HOUR, "border-gwlightred"],
    ["a desk whose clock is behind", -MINUTE, "border-gwgreen"],
  ])("colors a game out for %s", (_label, age, border) => {
    jest.useFakeTimers();
    render(list([checkOut({}, age)]));
    expect(screen.getByRole("listitem")).toHaveClass(border);
  });

  it.each([
    ["under 3 hours", 3 * HOUR - MINUTE, null],
    ["3 hours", 3 * HOUR, "text-yellow-400"],
    ["5 hours", 5 * HOUR, "text-gwlightred"],
  ])("marks a game out for %s without relying on color", (_label, age, iconClass) => {
    jest.useFakeTimers();
    render(list([checkOut({}, age)]));
    const icon = screen.getByText(/Ada \(101\)/).querySelector("svg");
    if (iconClass) expect(icon).toHaveClass(iconClass);
    else expect(icon).toBeNull();
  });

  it("keeps the time out current", () => {
    jest.useFakeTimers();
    render(list([checkOut({}, 3 * HOUR - MINUTE)]));
    expect(screen.getByText(/^2h 59m/)).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(MINUTE));
    expect(screen.getByText(/^3h 0m/)).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveClass("border-yellow-400");
  });

  it("shows when it is loading", () => {
    render(list());
    expect(screen.getByLabelText("Loading Recent Checkouts")).toBeInTheDocument();
  });

  it("says when it couldn't be loaded", () => {
    render(list(undefined, true));
    expect(screen.getByText(/couldn't be loaded/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Loading Recent Checkouts")).not.toBeInTheDocument();
  });

  it("keeps the last list when a refresh fails", () => {
    render(list([checkOut()], true));
    expect(screen.getByText(/may be out of date/)).toBeInTheDocument();
    expect(screen.getByText("Azul (42)")).toBeInTheDocument();
  });
});

it("explains the colors, shortest time first", () => {
  render(<CheckOutsLegend />);
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "< 3h",
    "≥ 3h",
    "≥ 5h",
  ]);
  const icons = screen.getAllByRole("listitem").map((li) => li.querySelector("svg")?.innerHTML);
  expect(icons[0]).toBeUndefined();
  expect(icons[1]).toBeDefined();
  expect(icons[2]).toBeDefined();
  expect(icons[1]).not.toBe(icons[2]);
});
