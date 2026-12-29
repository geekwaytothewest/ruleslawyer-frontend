import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import useSWR, { SWRConfig } from "swr";
import CreateOrganization from "@/components/organization/create-organization";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import {
  toastCreateOrganizationError,
  toastNetworkError,
} from "@/utilities/toastFetchError";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
jest.mock("@/utilities/toastFetchError", () => ({
  toastCreateOrganizationError: jest.fn(),
  toastNetworkError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const loadPermissions = jest.fn(async () => ({}));

const signInAs = (user?: { superAdmin: boolean }, organizations: object[] = []) =>
  (usePermissions as jest.Mock).mockReturnValue({
    permissions: {
      user: { data: user },
      organizations: { data: organizations },
      conventions: { data: [] },
    },
  });

// Stands in for the sidebar, which shares the cached permissions.
function Sidebar() {
  useSWR(["GET", "/permissions/me", "tok"], loadPermissions);
  return null;
}

const renderButton = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <Sidebar />
      <CreateOrganization />
    </SWRConfig>
  );

const open = () =>
  userEvent.click(screen.getByRole("button", { name: "Create Organization" }));
const save = () => screen.getByRole("button", { name: "Save" });

describe("CreateOrganization", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock.mockReset();
    signInAs({ superAdmin: true });
  });

  it.each([
    ["an organization admin", { superAdmin: false }, [{ organizationId: 7, admin: true }]],
    ["someone whose permissions haven't loaded", undefined, []],
  ])("isn't offered to %s", (_, user, organizations) => {
    signInAs(user, organizations);
    renderButton();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("creates the organization, closes, and refreshes the list and sidebar", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    renderButton();
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "  Geekway ");
    loadPermissions.mockClear();
    await userEvent.click(save());

    expect(fetchMock).toHaveBeenCalledWith("POST", "/org", { name: "Geekway" }, "tok");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(loadPermissions).toHaveBeenCalledTimes(1);
  });

  it("needs a name, and starts blank each time it opens", async () => {
    renderButton();
    await open();
    expect(save()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Name"), "   {Enter}");
    expect(save()).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText("Name"), "Geekway");
    expect(save()).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await open();
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("sends one request however often Enter is pressed", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    renderButton();
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "Geekway{Enter}{Enter}");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["is rejected", async () => ({ ok: false, status: 409 }), toastCreateOrganizationError],
    ["can't be sent", () => Promise.reject(new Error("offline")), toastNetworkError],
  ])("says so and allows another try when it %s", async (_, respond, toast) => {
    fetchMock.mockImplementation(respond);
    renderButton();
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "Geekway");
    await userEvent.click(save());

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(save()).toBeEnabled());
    expect(screen.getByLabelText("Name")).toHaveValue("Geekway");
    expect(refresh).not.toHaveBeenCalled();
  });
});
