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

  describe("an image that finished loading before React attached its handlers", () => {
    // On a server-rendered page the browser can load (or fail to load) the
    // <img> before hydration, so its error event is never seen. Stub what the
    // browser reports for an image that is already done.
    function stubLoadedImage(naturalWidth: number) {
      jest
        .spyOn(HTMLImageElement.prototype, "complete", "get")
        .mockReturnValue(true);
      jest
        .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
        .mockReturnValue(naturalWidth);
    }

    afterEach(() => jest.restoreAllMocks());

    it("shows the placeholder when the load already failed", () => {
      stubLoadedImage(0);
      const { container } = render(
        <GameCover game={{ id: 1, name: "Azul", lastBGGSync: null }} />
      );

      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(container.querySelector("svg")).toBeInTheDocument();
    });

    it("keeps the cover when the load already succeeded", () => {
      stubLoadedImage(300);
      render(<GameCover game={{ id: 1, name: "Azul", lastBGGSync: null }} />);

      expect(screen.getByRole("img", { name: "Azul" })).toBeInTheDocument();
    });
  });
});
