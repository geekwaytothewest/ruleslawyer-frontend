import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import ConView from "@/app/dashboard/convention/[conId]/page";
import frontendFetch from "@/utilities/frontendFetch";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());

const fetchMock = frontendFetch as jest.Mock;

// The page unwraps its params promise with use(), so it suspends first.
const renderPage = () =>
  act(async () => {
    render(
      <Suspense>
        <ConView params={Promise.resolve({ conId: "5" })} />
      </Suspense>
    );
  });

describe("ConView", () => {
  beforeEach(() => fetchMock.mockReset());

  it("shows a loading state until the convention resolves", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    await renderPage();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("fetches the convention and shows its name and theme", async () => {
    fetchMock.mockResolvedValue({
      json: async () => ({ id: 5, name: "GeekWay 2026", theme: "Pirates" }),
    });
    await renderPage();

    expect(fetchMock).toHaveBeenCalledWith("GET", "/con/5", null, "tok");
    expect(screen.getByRole("heading", { name: "GeekWay 2026" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pirates" })).toBeInTheDocument();
  });

  it("says so when there is no convention", async () => {
    fetchMock.mockResolvedValue({ json: async () => null });
    await renderPage();
    expect(screen.getByText("No convention data")).toBeInTheDocument();
  });
});
