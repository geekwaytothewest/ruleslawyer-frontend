import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import LibrarianView from "@/app/dashboard/convention/[conId]/librarian/page";

jest.mock("@/components/librarian/librarian-desk", () => ({
  __esModule: true,
  default: ({ conventionId }: { conventionId: number }) => (
    <div data-testid="desk">{JSON.stringify(conventionId)}</div>
  ),
}));

it("opens the desk of the convention in the URL", async () => {
  // The page unwraps its params promise with use(), so it suspends first.
  await act(async () => {
    render(
      <Suspense>
        <LibrarianView params={Promise.resolve({ conId: "5" })} />
      </Suspense>
    );
  });
  expect(screen.getByTestId("desk").textContent).toBe("5");
});
