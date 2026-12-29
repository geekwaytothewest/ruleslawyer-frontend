import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useDisclosure } from "@/utilities/useDisclosure";
import UserModal from "@/components/user/user-modal";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import type { UserPermissionRow } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastSaveError: jest.fn(),
}));
// Keep real heroui components, but stub addToast so no ToastProvider is needed.
jest.mock("@heroui/react", () => ({
  ...jest.requireActual("@heroui/react"),
  addToast: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const usePermissionsMock = usePermissions as jest.Mock;

function mockPermissions(opts: { superAdmin?: boolean } = {}) {
  usePermissionsMock.mockReturnValue({
    permissions: {
      user: { data: { superAdmin: opts.superAdmin ?? false } },
      organizations: { data: [] },
      conventions: { data: [] },
    },
    isLoading: false,
    isError: {},
  });
}

function openDisclosure() {
  const onClose = jest.fn();
  const disclosure = { isOpen: true, onOpen: jest.fn(), onClose } as unknown as ReturnType<
    typeof useDisclosure
  >;
  return { disclosure, onClose };
}

function makeUser(over: Partial<UserPermissionRow> = {}): UserPermissionRow {
  return {
    id: 1,
    userId: 1,
    organizationId: 7,
    admin: false,
    geekGuide: false,
    librarian: false,
    kiosk: false,
    readOnly: false,
    attendee: false,
    user: { id: 1, name: "Ada Lovelace", email: "ada@test.dev" },
    conventions: [],
    ...over,
  } as UserPermissionRow;
}

describe("UserModal — layout", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("titles the modal with the existing user's name and hides the email field", async () => {
    render(
      <UserModal userIn={makeUser()} disclosure={openDisclosure().disclosure} userType="organization" />
    );
    expect(await screen.findByText("User Editor - Ada Lovelace")).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("shows 'New User' and an email field when adding", async () => {
    render(
      <UserModal organizationId={7} disclosure={openDisclosure().disclosure} userType="organization" />
    );
    expect(await screen.findByText("User Editor - New User")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("shows the Attendee checkbox for convention users (not Read Only)", async () => {
    render(
      <UserModal userIn={makeUser()} disclosure={openDisclosure().disclosure} userType="convention" />
    );
    await screen.findByText("User Editor - Ada Lovelace");
    expect(screen.getByRole("checkbox", { name: "Attendee" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Read Only" })).not.toBeInTheDocument();
  });
});

describe("UserModal — organization save", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("PUTs an edited organization user with its permission flags", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    const { disclosure, onClose } = openDisclosure();
    const onSaved = jest.fn();
    render(
      <UserModal
        userIn={makeUser({ id: 55, admin: true, geekGuide: false, readOnly: true })}
        disclosure={disclosure}
        onSaved={onSaved}
        userType="organization"
      />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/userOrgPerm/55",
      { admin: true, geekGuide: false, librarian: false, kiosk: false, readOnly: true },
      "tok"
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalled();
  });

  it("POSTs a new organization user with the entered email", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(
      <UserModal organizationId={7} disclosure={openDisclosure().disclosure} userType="organization" />
    );

    await userEvent.type(await screen.findByLabelText("Email"), "new@test.dev");
    await userEvent.click(screen.getByRole("checkbox", { name: "Admin" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/userOrgPerm/organization/7/addUser",
      { email: "new@test.dev", admin: true, geekGuide: false, librarian: false, kiosk: false, readOnly: false },
      "tok"
    );
  });

  it("POSTs kiosk=true when the Kiosk checkbox is toggled", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(
      <UserModal organizationId={7} disclosure={openDisclosure().disclosure} userType="organization" />
    );

    await userEvent.type(await screen.findByLabelText("Email"), "kiosk@test.dev");
    await userEvent.click(screen.getByRole("checkbox", { name: "Kiosk" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/userOrgPerm/organization/7/addUser",
      { email: "kiosk@test.dev", admin: false, geekGuide: false, librarian: false, kiosk: true, readOnly: false },
      "tok"
    );
  });
});

describe("UserModal — convention save", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("PUTs an edited convention user with the attendee flag", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(
      <UserModal
        userIn={makeUser({ id: 88, admin: false, geekGuide: true, attendee: true })}
        disclosure={openDisclosure().disclosure}
        userType="convention"
      />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/userConPerm/88",
      { admin: false, geekGuide: true, librarian: false, kiosk: false, attendee: true },
      "tok"
    );
  });

  it.each(["organization", "convention"] as const)(
    "flips an existing %s user's librarian flag without touching geek guide",
    async (userType) => {
      fetchMock.mockResolvedValue({ ok: true });
      render(
        <UserModal
          userIn={makeUser({ id: 88, geekGuide: true, librarian: true })}
          disclosure={openDisclosure().disclosure}
          userType={userType}
        />
      );

      const box = await screen.findByRole("checkbox", { name: "Librarian" });
      expect(box).toBeChecked();
      await userEvent.click(box);
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(fetchMock).toHaveBeenCalledWith(
        "PUT",
        userType === "organization" ? "/userOrgPerm/88" : "/userConPerm/88",
        expect.objectContaining({ geekGuide: true, librarian: false }),
        "tok"
      );
    }
  );

  it("POSTs a new convention user to the convention endpoint", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(
      <UserModal
        conventionId={3}
        disclosure={openDisclosure().disclosure}
        userType="convention"
      />
    );

    await userEvent.type(await screen.findByLabelText("Email"), "con@test.dev");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/userConPerm/convention/3/addUser",
      { email: "con@test.dev", admin: false, geekGuide: false, librarian: false, kiosk: false, attendee: false },
      "tok"
    );
  });
});

describe("UserModal — failures & permissions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
  });

  it("does not call onSaved or close when the server rejects the save", async () => {
    mockPermissions({ superAdmin: true });
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    const { disclosure, onClose } = openDisclosure();
    const onSaved = jest.fn();

    render(
      <UserModal userIn={makeUser({ id: 55 })} disclosure={disclosure} onSaved={onSaved} userType="organization" />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("hides Save from read-only viewers", async () => {
    mockPermissions({ superAdmin: false });
    render(
      <UserModal userIn={makeUser()} disclosure={openDisclosure().disclosure} userType="organization" />
    );
    await screen.findByText("User Editor - Ada Lovelace");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});

describe("UserModal — reporting failed saves", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    jest.mocked(toastSaveError).mockClear();
    jest.mocked(toastNetworkError).mockClear();
    mockPermissions({ superAdmin: true });
  });

  const saves = [
    ["editing an organization user", { userType: "organization", userIn: makeUser() }],
    ["adding an organization user", { userType: "organization", organizationId: 7 }],
    ["editing a convention user", { userType: "convention", userIn: makeUser() }],
    ["adding a convention user", { userType: "convention", conventionId: 3 }],
  ] as const;

  async function save(props: (typeof saves)[number][1]) {
    const { disclosure, onClose } = openDisclosure();
    const onSaved = jest.fn();
    render(<UserModal {...props} disclosure={disclosure} onSaved={onSaved} />);
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    return { onClose, onSaved };
  }

  it.each(saves)("reports a rejection when %s, and stays open", async (_name, props) => {
    const response = { ok: false, status: 403 };
    fetchMock.mockResolvedValue(response);
    const { onClose, onSaved } = await save(props);

    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(response));
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each(saves)("reports a network failure when %s, and stays open", async (_name, props) => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const { onClose, onSaved } = await save(props);

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each(saves)("closes once saved when %s", async (_name, props) => {
    fetchMock.mockResolvedValue({ ok: true });
    const { onClose, onSaved } = await save(props);

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});

describe("UserModal — organization admins", () => {
  function mockOrgAdmin(organizationId: number, admin = true) {
    usePermissionsMock.mockReturnValue({
      permissions: {
        user: { data: { superAdmin: false } },
        organizations: { data: [{ organizationId, admin }] },
        conventions: { data: [] },
      },
      isLoading: false,
      isError: {},
    });
  }

  const canSave = () => screen.queryByRole("button", { name: "Save" }) !== null;

  it.each([
    ["an admin of the user's organization", 7, true, true],
    ["a non-admin of it", 7, false, false],
    ["an admin of another organization", 8, true, false],
  ])("editing, as %s", async (_who, organizationId, admin, expected) => {
    mockOrgAdmin(organizationId, admin);
    render(
      <UserModal userIn={makeUser()} disclosure={openDisclosure().disclosure} userType="organization" />
    );
    await screen.findByText("User Editor - Ada Lovelace");
    expect(canSave()).toBe(expected);
  });

  it.each([
    ["an admin of the organization", 7, true, true],
    ["a non-admin of it", 7, false, false],
    ["an admin of another organization", 8, true, false],
  ])("adding, as %s", async (_who, organizationId, admin, expected) => {
    mockOrgAdmin(organizationId, admin);
    render(
      <UserModal organizationId={7} disclosure={openDisclosure().disclosure} userType="organization" />
    );
    await screen.findByText("User Editor - New User");
    expect(canSave()).toBe(expected);
  });

  it("stays read-only when the viewer has no loaded permission record", async () => {
    usePermissionsMock.mockReturnValue({
      permissions: { user: { data: null }, organizations: {}, conventions: {} },
      isLoading: false,
      isError: {},
    });
    render(
      <UserModal userIn={makeUser()} disclosure={openDisclosure().disclosure} userType="organization" />
    );
    await screen.findByText("User Editor - Ada Lovelace");
    expect(canSave()).toBe(false);
  });

  it("renders nothing while closed", () => {
    mockOrgAdmin(7);
    const disclosure = { ...openDisclosure().disclosure, isOpen: false };
    const { container } = render(
      <UserModal userIn={makeUser()} disclosure={disclosure} userType="organization" />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
