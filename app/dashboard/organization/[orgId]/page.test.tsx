import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import OrgView from "@/app/dashboard/organization/[orgId]/page";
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
        <OrgView params={Promise.resolve({ orgId: "7" })} />
      </Suspense>
    );
  });

describe("OrgView", () => {
  beforeEach(() => fetchMock.mockReset());

  it("shows a loading state until the organization resolves", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    await renderPage();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("fetches the organization and links to each of its sections", async () => {
    fetchMock.mockResolvedValue({ json: async () => ({ id: 7, name: "GeekWay" }) });
    await renderPage();

    expect(fetchMock).toHaveBeenCalledWith("GET", "/org/7", null, "tok");
    const links = screen
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]);
    expect(links).toEqual([
      ["Conventions", "/dashboard/organization/7/conventions"],
      ["Games", "/dashboard/organization/7/games"],
      ["Collections", "/dashboard/organization/7/collections"],
      ["Users", "/dashboard/organization/7/users"],
      ["Convention Types", "/dashboard/organization/7/convention-types"],
    ]);
  });

  it("says so when there is no organization", async () => {
    fetchMock.mockResolvedValue({ json: async () => null });
    await renderPage();
    expect(screen.getByText("No organization data")).toBeInTheDocument();
  });
});
