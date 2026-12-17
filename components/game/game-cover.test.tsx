import { render, screen, fireEvent } from "@testing-library/react";
import GameCover from "@/components/game/game-cover";

// GameCard's tests cover the cover-route URL, cache busting and the retry when
// new art arrives; these cover the cases only the checkout/play cards hit.
describe("GameCover", () => {
  it("shows the placeholder icon, not an image, when there is no game", () => {
    const { container } = render(<GameCover game={null} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("keeps the placeholder after a failed load until the source changes", () => {
    const { rerender } = render(
      <GameCover game={{ id: 1, name: "Azul", lastBGGSync: null }} />
    );
    fireEvent.error(screen.getByRole("img", { name: "Azul" }));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();

    // Same game, same source (e.g. a parent re-render): still the placeholder.
    rerender(<GameCover game={{ id: 1, name: "Azul", lastBGGSync: null }} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();

    // A different game has a different source, so its cover is tried.
    rerender(<GameCover game={{ id: 2, name: "Catan", lastBGGSync: null }} />);
    expect(screen.getByRole("img", { name: "Catan" })).toBeInTheDocument();
  });
});
