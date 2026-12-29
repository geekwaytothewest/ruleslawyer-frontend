import { render, screen } from "@testing-library/react";
import Organizations from "@/app/dashboard/organizations/page";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";

jest.mock("@/components/organization/create-organization", () => ({
  __esModule: true,
  default: () => <button>Create Organization</button>,
}));
jest.mock("@/lib/auth0", () => ({ auth0: { getSession: jest.fn() } }));
jest.mock("@/utilities/backendFetch", () => jest.fn());

const getSession = auth0.getSession as jest.Mock;
const fetchMock = backendFetch as jest.Mock;

describe("Organizations", () => {
  beforeEach(() => {
    getSession.mockReset();
    fetchMock.mockReset();
  });

  it("links to each of the signed-in user's organizations", async () => {
    getSession.mockResolvedValue({ user: { email: "u@test.dev" } });
    fetchMock.mockResolvedValue({
      json: async () => [
        { organizationId: 7, organization: { name: "GeekWay" } },
        { organizationId: 8, organization: { name: "Other Org" } },
      ],
    });

    render(await Organizations());

    expect(fetchMock).toHaveBeenCalledWith("GET", "/userOrgPerm/me");
    expect(screen.getByRole("link", { name: "GeekWay" })).toHaveAttribute(
      "href",
      "/dashboard/organization/7"
    );
    expect(screen.getByRole("link", { name: "Other Org" })).toHaveAttribute(
      "href",
      "/dashboard/organization/8"
    );
    expect(screen.getByRole("button", { name: "Create Organization" })).toBeInTheDocument();
  });

  it("lists organizations alphabetically, ignoring case", async () => {
    getSession.mockResolvedValue({ user: { email: "u@test.dev" } });
    fetchMock.mockResolvedValue({
      json: async () =>
        ["Zebra", "apple", "Mango", "Banana"].map((name, i) => ({
          organizationId: i + 1,
          organization: { name },
        })),
    });

    render(await Organizations());

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "apple",
      "Banana",
      "Mango",
      "Zebra",
    ]);
  });

  it("fetches and lists nothing without a session", async () => {
    getSession.mockResolvedValue(null);

    render(await Organizations());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
