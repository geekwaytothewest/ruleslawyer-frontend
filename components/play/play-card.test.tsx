import { render, screen, within } from "@testing-library/react";
import PlayCard from "@/components/play/play-card";
import type { PlayWithCheckOut, PlayerWithAttendee } from "@/types/models";

function makePlayer(
  id: number,
  attendeeId: number,
  badgeName: string,
  over: Partial<PlayerWithAttendee> = {}
): PlayerWithAttendee {
  return {
    id,
    checkOutId: 1,
    attendeeId,
    rating: null,
    wantToWin: false,
    attendee: { id: attendeeId, badgeName },
    ...over,
  };
}

function makePlay(over: Partial<PlayWithCheckOut["checkOut"]> = {}): PlayWithCheckOut {
  return {
    ...makePlayer(5, 7, "Ada"),
    checkOut: {
      id: 1,
      attendeeId: 7,
      attendee: { id: 7, badgeName: "Ada" },
      checkOut: "2026-04-10T15:00:00Z",
      checkIn: "2026-04-10T17:00:00Z",
      copyId: 3,
      submitted: true,
      copy: {
        id: 3,
        gameId: 42,
        game: { id: 42, name: "Azul", lastBGGSync: null },
      },
      players: [
        makePlayer(5, 7, "Ada"),
        makePlayer(6, 8, "Grace"),
        makePlayer(9, 11, "Margaret"),
      ],
      ...over,
    },
  } as unknown as PlayWithCheckOut;
}

describe("PlayCard", () => {
  it("shows the game's name and cover thumbnail", () => {
    render(<PlayCard play={makePlay()} />);
    const card = screen.getByRole("article", { name: "Play of Azul" });
    expect(within(card).getByText("Azul")).toBeInTheDocument();
    expect(
      within(card).getByRole("img", { name: "Azul" }).getAttribute("src")
    ).toMatch(/\/game\/42\/cover$/);
  });

  it("shows when the play happened (its checkout time), in convention time", () => {
    render(<PlayCard play={makePlay()} />);
    expect(screen.getByText(/^Apr 10, 2026, 10:00\sAM$/)).toHaveAttribute(
      "datetime",
      "2026-04-10T15:00:00Z"
    );
  });

  it("shows who checked the game out, even when they didn't play", () => {
    render(
      <PlayCard
        play={makePlay({
          attendeeId: 20,
          attendee: { id: 20, badgeName: "Katherine" },
        })}
      />
    );
    expect(screen.getByText("Checked out by:").parentElement).toHaveTextContent(
      /^Checked out by: Katherine$/
    );
  });

  it("marks the viewer when they checked the game out", () => {
    render(<PlayCard play={makePlay()} />);
    expect(screen.getByText("Checked out by:").parentElement).toHaveTextContent(
      /^Checked out by: Ada \(you\)$/
    );
  });

  it("marks only the borrower's bubble, by color and icon", () => {
    render(
      <PlayCard
        play={makePlay({
          attendeeId: 8,
          attendee: { id: 8, badgeName: "Grace" },
        })}
      />
    );
    const highlighted = screen
      .getAllByRole("listitem")
      .filter((li) => li.classList.contains("border-gwlightorange"))
      .map((li) => li.firstElementChild?.textContent);
    expect(highlighted).toEqual(["Grace"]);
    const withIcon = screen
      .getAllByRole("listitem")
      .filter((li) => li.firstElementChild?.querySelector("svg"))
      .map((li) => li.firstElementChild?.textContent);
    expect(withIcon).toEqual(["Grace"]);
  });

  it("falls back to a placeholder when the borrower has no badge name", () => {
    render(
      <PlayCard play={makePlay({ attendee: { id: 20, badgeName: "" } })} />
    );
    expect(screen.getByText("Checked out by:").parentElement).toHaveTextContent(
      "[unknown attendee]"
    );
  });

  it("leaves the line out when the backend doesn't send the borrower", () => {
    render(<PlayCard play={makePlay({ attendee: undefined })} />);
    expect(screen.queryByText("Checked out by:")).not.toBeInTheDocument();
  });

  it("lists every player at the table in order, marking the viewer", () => {
    render(<PlayCard play={makePlay()} />);
    const players = within(screen.getByRole("list", { name: "Players" }))
      .getAllByRole("listitem")
      .map((li) => li.firstElementChild?.textContent);
    expect(players).toEqual(["Ada (you)", "Grace", "Margaret"]);
  });

  it("shows each player's own rating and whether they want to win", () => {
    render(
      <PlayCard
        play={makePlay({
          players: [
            makePlayer(5, 7, "Ada", { rating: 4, wantToWin: true }),
            makePlayer(6, 8, "Grace"),
          ],
        })}
      />
    );
    const [ada, grace] = screen.getAllByRole("listitem");

    expect(within(ada).getByText("4★")).toBeInTheDocument();
    expect(within(ada).getByText("Rated 4 out of 5")).toBeInTheDocument();
    expect(within(ada).getByText("Entered to win")).toBeInTheDocument();

    expect(within(grace).getByText("No rating")).toBeInTheDocument();
    expect(within(grace).getByText("Not entered to win")).toBeInTheDocument();
  });

  it("falls back to a placeholder for a player with no badge name", () => {
    render(
      <PlayCard
        play={makePlay({
          players: [makePlayer(5, 7, "Ada"), makePlayer(6, 8, "")],
        })}
      />
    );
    expect(screen.getByText("[unknown player]")).toBeInTheDocument();
  });

  it("falls back to a placeholder name and icon when no copy is linked", () => {
    render(<PlayCard play={makePlay({ copyId: null, copy: null })} />);
    expect(
      screen.getByRole("article", { name: "Play of [unknown game]" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows an Edit Play button only when given where to edit", () => {
    const { rerender } = render(<PlayCard play={makePlay()} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    rerender(<PlayCard play={makePlay()} editHref="/dashboard/play/1" />);
    const link = screen.getByRole("link", { name: /^Edit Play for / });
    expect(link).toHaveAttribute("href", "/dashboard/play/1");
    expect(link).toHaveTextContent("Edit Play");
  });
});
