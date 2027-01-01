import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useDisclosure } from "@/utilities/useDisclosure";
import ConventionModal from "@/components/convention/convention-modal";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import type { Convention } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastSaveError: jest.fn(),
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

const openDisclosure = () =>
  ({ isOpen: true, onOpen: jest.fn(), onClose: jest.fn() } as unknown as ReturnType<
    typeof useDisclosure
  >);

// The modal stays in its loading state until the convention-type list resolves,
// so every test needs this fetch to return an array.
function mockConventionTypes() {
  fetchMock.mockResolvedValue({ ok: true, json: async () => [{ id: 1, name: "Annual" }] });
}

function makeConvention(over: Partial<Convention> = {}): Convention {
  return {
    id: 5,
    organizationId: 7,
    name: "GeekwayCon",
    theme: "Pirates",
    typeId: 1,
    tteConventionId: "tte-1",
    startDate: "2026-07-01T15:00:00.000Z",
    endDate: "2026-07-05T15:00:00.000Z",
    playAndWinOpen: true,
    ...over,
  } as Convention;
}

const playAndWinOpen = () =>
  screen.getByRole("checkbox", { name: "Play and Win open" });

describe("ConventionModal", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
    mockConventionTypes();
  });

  it("titles the modal 'Create' and loads the convention types", async () => {
    render(<ConventionModal organizationId={7} disclosure={openDisclosure()} />);

    expect(await screen.findByText("Create Convention")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "GET",
      "/org/7/conventionTypes",
      null,
      "tok"
    );
  });

  it("titles the modal 'Edit' and prefills the name/theme when editing", async () => {
    render(
      <ConventionModal
        conventionIn={makeConvention()}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure()}
      />
    );

    expect(await screen.findByText("Edit Convention")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("GeekwayCon");
    expect(screen.getByLabelText("Theme")).toHaveValue("Pirates");
  });

  it("POSTs a new convention with the entered details and ISO dates", async () => {
    render(<ConventionModal organizationId={7} disclosure={openDisclosure()} />);

    await userEvent.type(await screen.findByLabelText("Name"), "New Con");
    await userEvent.type(screen.getByLabelText("Theme"), "Space");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    const call = fetchMock.mock.calls.find((c) => c[0] === "POST" && c[1] === "/org/7/con");
    expect(call).toBeTruthy();
    const [, , body, token] = call!;
    expect(body).toMatchObject({ name: "New Con", theme: "Space" });
    expect(typeof body.startDate).toBe("string");
    expect(typeof body.endDate).toBe("string");
    expect(token).toBe("tok");
  });

  it("PUTs to the convention endpoint when editing", async () => {
    render(
      <ConventionModal
        conventionIn={makeConvention({ id: 5 })}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure()}
      />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    const call = fetchMock.mock.calls.find((c) => c[0] === "PUT" && c[1] === "/con/5");
    expect(call).toBeTruthy();
    expect(call![2]).toMatchObject({
      name: "GeekwayCon",
      theme: "Pirates",
      tteConventionId: "tte-1",
      type: { connect: { id: 1 } },
    });
  });

  it("hides Save from read-only viewers", async () => {
    mockPermissions({ superAdmin: false });
    render(
      <ConventionModal
        conventionIn={makeConvention()}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure()}
      />
    );

    await screen.findByText("Edit Convention");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  describe("Play and Win open", () => {
    it("starts a new convention open, and sends that", async () => {
      render(<ConventionModal organizationId={7} disclosure={openDisclosure()} />);

      await userEvent.type(await screen.findByLabelText("Name"), "New Con");
      expect(playAndWinOpen()).toBeChecked();
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      const call = fetchMock.mock.calls.find(
        (c) => c[0] === "POST" && c[1] === "/org/7/con"
      );
      expect(call![2]).toMatchObject({ playAndWinOpen: true });
    });

    it("shows a closed convention as closed", async () => {
      render(
        <ConventionModal
          conventionIn={makeConvention({ playAndWinOpen: false })}
          conventionId={5}
          organizationId={7}
          disclosure={openDisclosure()}
        />
      );

      await screen.findByText("Edit Convention");
      expect(playAndWinOpen()).not.toBeChecked();
    });

    it("closes it to cut off entries, and reopens it", async () => {
      render(
        <ConventionModal
          conventionIn={makeConvention()}
          conventionId={5}
          organizationId={7}
          disclosure={openDisclosure()}
        />
      );
      await screen.findByText("Edit Convention");

      await userEvent.click(playAndWinOpen());
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      const puts = () =>
        fetchMock.mock.calls.filter((c) => c[0] === "PUT" && c[1] === "/con/5");
      expect(puts()[0][2]).toMatchObject({ playAndWinOpen: false });

      await userEvent.click(playAndWinOpen());
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(puts()[1][2]).toMatchObject({ playAndWinOpen: true });
    });

    it("prefills it from a fetched convention", async () => {
      fetchMock.mockImplementation(async (_method: string, url: string) => ({
        ok: true,
        json: async () =>
          url === "/con/5"
            ? makeConvention({ playAndWinOpen: false })
            : [{ id: 1, name: "Annual" }],
      }));
      render(
        <ConventionModal
          conventionId={5}
          organizationId={7}
          disclosure={openDisclosure()}
        />
      );

      await screen.findByText("Edit Convention");
      await waitFor(() => expect(playAndWinOpen()).not.toBeChecked());
    });

    it("can't be changed by read-only viewers", async () => {
      mockPermissions({ superAdmin: false });
      render(
        <ConventionModal
          conventionIn={makeConvention()}
          conventionId={5}
          organizationId={7}
          disclosure={openDisclosure()}
        />
      );

      await screen.findByText("Edit Convention");
      expect(playAndWinOpen()).toBeDisabled();
    });
  });
});

describe("ConventionModal — saving", () => {
  const types = [
    { id: 1, name: "Annual" },
    { id: 2, name: "Mini" },
  ];

  /** Answer the type list as usual, and the save with `save`. */
  function routeSave(save: () => Promise<unknown>) {
    fetchMock.mockImplementation((method: string) =>
      method === "GET" ? Promise.resolve({ ok: true, json: async () => types }) : save()
    );
  }

  beforeEach(() => {
    fetchMock.mockReset();
    jest.mocked(toastSaveError).mockClear();
    jest.mocked(toastNetworkError).mockClear();
    mockPermissions({ superAdmin: true });
  });

  const modes = [
    ["editing", { conventionIn: makeConvention(), conventionId: 5 }],
    ["creating", {}],
  ] as const;

  async function save(props: (typeof modes)[number][1]) {
    const disclosure = openDisclosure();
    render(<ConventionModal {...props} organizationId={7} disclosure={disclosure} />);
    const name = await screen.findByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Con");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    return disclosure;
  }

  it.each(modes)("closes once saved when %s", async (_mode, props) => {
    routeSave(async () => ({ ok: true, json: async () => ({ id: 5 }) }));
    const { onClose } = await save(props);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it.each(modes)("reports a rejection when %s, and stays open", async (_mode, props) => {
    const response = { ok: false, status: 403 };
    routeSave(async () => response);
    const { onClose } = await save(props);
    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(response));
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each(modes)("reports a network failure when %s, and stays open", async (_mode, props) => {
    routeSave(() => Promise.reject(new Error("offline")));
    const { onClose } = await save(props);
    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sends a changed type, TTE id and dates", async () => {
    routeSave(async () => ({ ok: true, json: async () => ({ id: 5 }) }));
    render(
      <ConventionModal
        conventionIn={makeConvention()}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure()}
      />
    );

    await userEvent.click(await screen.findByRole("button", { name: /Convention Type/ }));
    await userEvent.click(await screen.findByRole("option", { name: "Mini" }));
    const tteId = screen.getByLabelText("TTE Convention Id");
    await userEvent.clear(tteId);
    await userEvent.type(tteId, "tte-2");
    for (const label of ["Start Date", "End Date"]) {
      await userEvent.click(
        screen.getByRole("spinbutton", { name: new RegExp(`year.*${label}`) })
      );
      await userEvent.keyboard("{ArrowUp}");
    }
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock.mock.calls.find(([method]) => method === "PUT")![2]).toMatchObject({
      type: { connect: { id: 2 } },
      tteConventionId: "tte-2",
      startDate: "2027-07-01T15:00:00.000Z",
      endDate: "2027-07-05T15:00:00.000Z",
    });
  });
});

describe("ConventionModal — who can edit", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mockConventionTypes();
  });

  function mockRoles(
    orgs: { organizationId: number; admin: boolean }[],
    cons: { conventionId: number; admin: boolean }[] = []
  ) {
    usePermissionsMock.mockReturnValue({
      permissions: {
        user: { data: { superAdmin: false } },
        organizations: { data: orgs },
        conventions: { data: cons },
      },
      isLoading: false,
      isError: {},
    });
  }

  const canSave = () => screen.queryByRole("button", { name: "Save" }) !== null;

  it.each([
    ["an admin of its organization", [{ organizationId: 7, admin: true }], [], true],
    ["an admin of the convention", [], [{ conventionId: 5, admin: true }], true],
    [
      "a non-admin of both",
      [{ organizationId: 7, admin: false }],
      [{ conventionId: 5, admin: false }],
      false,
    ],
    [
      "an admin of others",
      [{ organizationId: 8, admin: true }],
      [{ conventionId: 6, admin: true }],
      false,
    ],
  ])("editing, as %s", async (_who, orgs, cons, expected) => {
    mockRoles(orgs, cons);
    render(
      <ConventionModal
        conventionIn={makeConvention()}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure()}
      />
    );
    await screen.findByText("Edit Convention");
    expect(canSave()).toBe(expected);
  });

  it("lets convention admins close Play and Win, keeping the type they can't list", async () => {
    mockRoles([], [{ conventionId: 5, admin: true }]);
    fetchMock.mockImplementation(async (method: string) =>
      method === "GET"
        ? { ok: false, status: 403, json: async () => ({ statusCode: 403 }) }
        : { ok: true, json: async () => ({ id: 5 }) }
    );
    render(
      <ConventionModal
        conventionIn={makeConvention({ type: { id: 1, name: "Annual" } } as Partial<Convention>)}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure()}
      />
    );

    const type = await screen.findByRole("button", { name: /Convention Type/ });
    expect(type).toBeDisabled();
    expect(type).toHaveTextContent("Annual");
    await userEvent.click(playAndWinOpen());
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock.mock.calls.find(([method]) => method === "PUT")).toMatchObject([
      "PUT",
      "/con/5",
      { playAndWinOpen: false, type: { connect: { id: 1 } } },
      "tok",
    ]);
  });

  it.each([
    ["an admin of the organization", 7, true, true],
    ["a non-admin of it", 7, false, false],
    ["an admin of another organization", 8, true, false],
  ])("creating, as %s", async (_who, organizationId, admin, expected) => {
    mockRoles([{ organizationId, admin }]);
    render(<ConventionModal organizationId={7} disclosure={openDisclosure()} />);
    await screen.findByText("Create Convention");
    expect(canSave()).toBe(expected);
  });

  it("stays read-only when the viewer has no loaded permission record", async () => {
    usePermissionsMock.mockReturnValue({
      permissions: { user: { data: null }, organizations: {}, conventions: {} },
      isLoading: false,
      isError: {},
    });
    render(<ConventionModal organizationId={7} disclosure={openDisclosure()} />);
    await screen.findByText("Create Convention");
    expect(canSave()).toBe(false);
  });

  it("renders nothing while closed", () => {
    mockRoles([]);
    const { container } = render(
      <ConventionModal organizationId={7} disclosure={{ ...openDisclosure(), isOpen: false }} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
