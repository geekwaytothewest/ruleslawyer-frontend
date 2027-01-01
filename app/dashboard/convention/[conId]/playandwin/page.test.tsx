import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import PlayAndWinView from "@/app/dashboard/convention/[conId]/playandwin/page";

jest.mock("@/components/playandwin/playandwin-kiosk", () => ({
  __esModule: true,
  default: ({ conventionId }: { conventionId: number }) => (
    <div data-testid="kiosk">{JSON.stringify(conventionId)}</div>
  ),
}));

it("opens the kiosk of the convention in the URL", async () => {
  // The page unwraps its params promise with use(), so it suspends first.
  await act(async () => {
    render(
      <Suspense>
        <PlayAndWinView params={Promise.resolve({ conId: "5" })} />
      </Suspense>
    );
  });
  expect(screen.getByTestId("kiosk").textContent).toBe("5");
});
