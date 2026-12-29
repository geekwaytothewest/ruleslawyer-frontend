import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UserGrid from "@/components/user/user-grid";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";

// The grid, card and modal together: the organization has to make it all the
// way down, as convention users come from the server without one.
jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");

const fetchMock = frontendFetch as jest.Mock;

async function renderAs(org: { organizationId: number; admin: boolean }) {
  (usePermissions as jest.Mock).mockReturnValue({
    permissions: {
      user: { data: { superAdmin: false } },
      organizations: { data: [org] },
      conventions: { data: [] },
    },
    isLoading: false,
    isError: {},
  });
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (method: string) => ({
    ok: true,
    json: async () =>
      method === "GET"
        ? [
            {
              id: 88,
              userId: 2,
              conventionId: 5,
              admin: false,
              geekGuide: false,
              librarian: false,
              kiosk: false,
              attendee: true,
              user: { id: 2, name: "Ada", email: "ada@test.dev" },
            },
          ]
        : {},
  }));
  render(<UserGrid conventionId={5} organizationId={7} userType="convention" />);
  return await screen.findByRole("button", { name: "Edit Ada" });
}

describe("Convention users", () => {
  it("can be edited by an admin of the organization", async () => {
    const card = await renderAs({ organizationId: 7, admin: true });
    expect(await screen.findByRole("button", { name: "Delete Ada" })).toBeInTheDocument();

    await userEvent.click(card);
    await userEvent.click(await screen.findByRole("checkbox", { name: "Librarian" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "PUT",
        "/userConPerm/88",
        { admin: false, geekGuide: false, librarian: true, kiosk: false, attendee: true },
        "tok"
      )
    );
  });

  it.each([
    ["a non-admin of the organization", { organizationId: 7, admin: false }],
    ["an admin of another organization", { organizationId: 8, admin: true }],
  ])("can't be edited by %s", async (_who, org) => {
    const card = await renderAs(org);
    await userEvent.click(card);
    expect(await screen.findByRole("checkbox", { name: "Librarian" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    // Checked last, as the card starts out read-only until it applies the
    // permissions. It is hidden behind the open modal by now.
    expect(
      screen.queryByRole("button", { name: "Delete Ada", hidden: true })
    ).not.toBeInTheDocument();
  });
});
