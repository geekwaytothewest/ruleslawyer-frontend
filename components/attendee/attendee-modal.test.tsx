import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useDisclosure } from "@/utilities/useDisclosure";
import AttendeeModal, { userLabel } from "@/components/attendee/attendee-modal";
import frontendFetch from "@/utilities/frontendFetch";
import usePermissions from "@/utilities/swr/usePermissions";
import type { Attendee } from "@/types/models";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok", user: { email: "u@test.dev" } } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/swr/usePermissions");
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

function makeAttendee(over: Partial<Attendee> = {}): Attendee {
  return {
    id: 1,
    conventionId: 5,
    badgeName: "Ada Lovelace",
    badgeFirstName: "Ada",
    badgeLastName: "Lovelace",
    legalName: "Augusta Ada King",
    userId: null,
    badgeNumber: "101",
    barcode: "*101*",
    badgeTypeId: null,
    tteBadgeNumber: null,
    tteBadgeId: null,
    email: "ada@test.dev",
    pronounsId: null,
    pronouns: null,
    checkedIn: false,
    printed: false,
    registrationCode: null,
    merch: null,
    eligibleForPrizes: true,
    lostBadge: false,
    ...over,
  } as Attendee;
}

describe("AttendeeModal", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    usePermissionsMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("titles the modal with the attendee's badge name and populates the fields", async () => {
    render(
      <AttendeeModal attendeeIn={makeAttendee()} disclosure={openDisclosure().disclosure} />
    );
    expect(await screen.findByText("Attendee Editor - Ada Lovelace")).toBeInTheDocument();
    expect(await screen.findByDisplayValue("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Augusta Ada King")).toBeInTheDocument();
    expect(screen.getByDisplayValue("ada@test.dev")).toBeInTheDocument();
  });

  it("shows 'New Attendee' when there is no attendee to edit", async () => {
    render(
      <AttendeeModal conventionId={5} disclosure={openDisclosure().disclosure} />
    );
    expect(await screen.findByText("Attendee Editor - New Attendee")).toBeInTheDocument();
  });

  it("PUTs the edited attendee fields to /attendee/:id on save", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    const { disclosure, onClose } = openDisclosure();
    const onSaved = jest.fn();

    render(
      <AttendeeModal
        attendeeIn={makeAttendee({ id: 55 })}
        disclosure={disclosure}
        onSaved={onSaved}
      />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/attendee/55",
      {
        badgeName: "Ada Lovelace",
        badgeFirstName: "Ada",
        badgeLastName: "Lovelace",
        legalName: "Augusta Ada King",
        badgeNumber: "101",
        barcode: "*101*",
        pronounsId: null,
        email: "ada@test.dev",
      },
      "tok"
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalled();
  });

  it("does not call onSaved or close when the server rejects the save", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    const { disclosure, onClose } = openDisclosure();
    const onSaved = jest.fn();

    render(
      <AttendeeModal attendeeIn={makeAttendee({ id: 55 })} disclosure={disclosure} onSaved={onSaved} />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("hides Save from a read-only viewer", async () => {
    mockPermissions({ superAdmin: false });
    render(
      <AttendeeModal attendeeIn={makeAttendee()} disclosure={openDisclosure().disclosure} />
    );
    await screen.findByText("Attendee Editor - Ada Lovelace");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("shows Save to an admin of the attendee's convention", async () => {
    usePermissionsMock.mockReturnValue({
      permissions: {
        user: { data: { superAdmin: false } },
        organizations: { data: [] },
        conventions: { data: [{ conventionId: 5, admin: true }] },
      },
      isLoading: false,
      isError: {},
    });
    render(
      <AttendeeModal
        attendeeIn={makeAttendee()}
        conventionId={5}
        disclosure={openDisclosure().disclosure}
      />
    );
    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("shows Save to an org admin who is not a convention admin", async () => {
    usePermissionsMock.mockReturnValue({
      permissions: {
        user: { data: { superAdmin: false } },
        organizations: { data: [{ organizationId: 7, admin: true }] },
        conventions: { data: [] },
      },
      isLoading: false,
      isError: {},
    });
    render(
      <AttendeeModal
        attendeeIn={makeAttendee()}
        conventionId={5}
        organizationId={7}
        disclosure={openDisclosure().disclosure}
      />
    );
    expect(await screen.findByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("does not close when the save request fails at the network level", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const { disclosure, onClose } = openDisclosure();
    const onSaved = jest.fn();

    render(
      <AttendeeModal attendeeIn={makeAttendee({ id: 55 })} disclosure={disclosure} onSaved={onSaved} />
    );

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["follows a changed badge number", "*101*", "*102*"],
    ["is kept when it was set by hand", "*777*", "*777*"],
  ])("the barcode %s", async (_, barcode, expected) => {
    render(
      <AttendeeModal attendeeIn={makeAttendee({ barcode })} disclosure={openDisclosure().disclosure} />
    );
    await userEvent.type(await screen.findByLabelText("Badge Number"), "{backspace}2");

    expect(screen.getByLabelText("Barcode")).toHaveValue(expected);
  });

  it("won't save without a badge number", async () => {
    render(<AttendeeModal conventionId={5} disclosure={openDisclosure().disclosure} />);
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe("Tabletop.Events sync", () => {
    const fromTte = { tteBadgeId: "badge-a", tteBadgeNumber: 12 };
    const renderWith = (over: Partial<Attendee>) => {
      const onSync = jest.fn();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee(over)}
          disclosure={openDisclosure().disclosure}
          onSync={onSync}
        />
      );
      return onSync;
    };

    it("is offered for an attendee from there", async () => {
      const onSync = renderWith(fromTte);
      await userEvent.click(await screen.findByRole("button", { name: "Sync with TTE" }));
      expect(onSync).toHaveBeenCalledTimes(1);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("is disabled, saying why, for someone added by hand", async () => {
      renderWith({});
      expect(await screen.findByRole("button", { name: "Sync with TTE" })).toBeDisabled();
      expect(screen.getByText(/didn't come from Tabletop.Events/)).toBeInTheDocument();
    });

    it("is disabled, saying why, for someone disconnected from it", async () => {
      renderWith({ ...fromTte, tteBadgeNumber: null });
      expect(await screen.findByRole("button", { name: "Sync with TTE" })).toBeDisabled();
      expect(screen.getByText(/attendee was disconnected from/)).toBeInTheDocument();
    });

    const disconnect = () =>
      screen.queryByRole("checkbox", { name: "Disconnect from Tabletop.Events" });

    it.each([true, false])("saves whether to disconnect (%s)", async (chosen) => {
      fetchMock.mockResolvedValue({ ok: true });
      const onSaved = jest.fn();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee(fromTte)}
          disclosure={openDisclosure().disclosure}
          onSync={jest.fn()}
          onSaved={onSaved}
        />
      );
      await screen.findByText("Attendee Editor - Ada Lovelace");
      if (chosen) await userEvent.click(disconnect()!);
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      const body = fetchMock.mock.calls.find(([, url]) => url === "/attendee/1")[2];
      expect(body.disconnectTte).toBe(chosen ? true : undefined);
      expect(onSaved.mock.calls[0][0].tteBadgeNumber).toBe(chosen ? null : undefined);
    });

    it("has nothing to disconnect for someone added by hand", async () => {
      renderWith({});
      await screen.findByText("Attendee Editor - Ada Lovelace");
      expect(disconnect()).not.toBeInTheDocument();
    });

    it("isn't offered to a read-only viewer", async () => {
      mockPermissions({ superAdmin: false });
      renderWith(fromTte);
      await screen.findByText("Attendee Editor - Ada Lovelace");
      expect(screen.queryByRole("button", { name: "Sync with TTE" })).not.toBeInTheDocument();
    });
  });

  describe("check-in", () => {
    const checkbox = () => screen.findByRole("checkbox", { name: "Checked in" });
    const sent = (url: string) =>
      fetchMock.mock.calls.filter((call) => call[1] === url).map((call) => call[2]);

    it.each([true, false])("flips it from %s on save", async (before) => {
      fetchMock.mockResolvedValue({ ok: true });
      const { disclosure, onClose } = openDisclosure();
      const onSaved = jest.fn();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ id: 55, checkedIn: before })}
          disclosure={disclosure}
          onSaved={onSaved}
        />
      );

      await userEvent.click(await checkbox());
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(sent("/attendee/55")).toEqual([
        expect.objectContaining({ checkedIn: !before }),
      ]);
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({ checkedIn: !before })
      );
    });

    it("can be flipped back after a later step of the save failed", async () => {
      fetchMock.mockImplementation(async (_: string, url: string) => ({
        ok: !url.endsWith("/prizeEligibility"),
        status: 403,
      }));
      render(
        <AttendeeModal attendeeIn={makeAttendee({ id: 55 })} disclosure={openDisclosure().disclosure} />
      );

      await userEvent.click(await checkbox());
      await userEvent.click(screen.getByRole("checkbox", { name: "Eligible to win prizes" }));
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(sent("/con/5/attendee/55/prizeEligibility")).toHaveLength(1));
      await userEvent.click(await checkbox());
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(sent("/attendee/55")).toHaveLength(2));
      expect(sent("/attendee/55").map((body) => body.checkedIn)).toEqual([true, false]);
    });

    it("is included when creating an attendee", async () => {
      fetchMock.mockResolvedValue({ ok: true });
      render(<AttendeeModal conventionId={5} disclosure={openDisclosure().disclosure} />);
      await userEvent.click(await checkbox());
      await userEvent.type(screen.getByLabelText("Badge Number"), "102");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(sent("/con/5/attendee")).toEqual([
        expect.objectContaining({
          checkedIn: true,
          badgeNumber: "102",
          barcode: "*102*",
        }),
      ]);
    });
  });

  describe("prize eligibility", () => {
    const checkbox = () =>
      screen.findByRole("checkbox", { name: "Eligible to win prizes" });
    const eligibilityCalls = () =>
      fetchMock.mock.calls.filter(([, url]) =>
        String(url).endsWith("/prizeEligibility")
      );

    it.each([true, false])("flips it from %s on save", async (before) => {
      fetchMock.mockResolvedValue({ ok: true });
      const { disclosure, onClose } = openDisclosure();
      const onSaved = jest.fn();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ id: 55, eligibleForPrizes: before })}
          disclosure={disclosure}
          onSaved={onSaved}
        />
      );

      const box = await checkbox();
      expect((box as HTMLInputElement).checked).toBe(before);
      await userEvent.click(box);
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(eligibilityCalls()).toEqual([
        [
          "PUT",
          "/con/5/attendee/55/prizeEligibility",
          { eligibleForPrizes: !before },
          "tok",
        ],
      ]);
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({ eligibleForPrizes: !before })
      );
    });

    it("sends nothing when it wasn't changed", async () => {
      fetchMock.mockResolvedValue({ ok: true });
      const { disclosure, onClose } = openDisclosure();
      render(<AttendeeModal attendeeIn={makeAttendee()} disclosure={disclosure} />);

      await userEvent.click(await screen.findByRole("button", { name: "Save" }));

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(eligibilityCalls()).toHaveLength(0);
    });

    it("stays open when the change is rejected", async () => {
      fetchMock.mockImplementation((_: string, url: string) =>
        Promise.resolve({ ok: !url.endsWith("/prizeEligibility"), status: 403 })
      );
      const { disclosure, onClose } = openDisclosure();
      render(<AttendeeModal attendeeIn={makeAttendee()} disclosure={disclosure} />);

      await userEvent.click(await checkbox());
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(eligibilityCalls()).toHaveLength(1));
      expect(onClose).not.toHaveBeenCalled();
    });

    it("can be flipped back after only the user link failed", async () => {
      fetchMock.mockImplementation((_: string, url: string) =>
        Promise.resolve({
          ok: !url.endsWith("/user"),
          status: 409,
          text: () => Promise.resolve("{}"),
        })
      );
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({
            userId: 7,
            user: { id: 7, email: "ada@example.com", name: "Ada" },
          })}
          disclosure={openDisclosure().disclosure}
        />
      );
      await userEvent.clear(await screen.findByDisplayValue("Ada (ada@example.com)"));
      await userEvent.tab();

      for (const expected of [1, 2]) {
        await userEvent.click(await checkbox());
        await userEvent.click(screen.getByRole("button", { name: "Save" }));
        await waitFor(() => expect(eligibilityCalls()).toHaveLength(expected));
      }
      expect(eligibilityCalls().map(([, , body]) => body)).toEqual([
        { eligibleForPrizes: false },
        { eligibleForPrizes: true },
      ]);
    });

    it("is included when creating an attendee", async () => {
      fetchMock.mockResolvedValue({ ok: true });
      render(<AttendeeModal conventionId={5} disclosure={openDisclosure().disclosure} />);

      await userEvent.click(await checkbox());
      await userEvent.type(screen.getByLabelText("Badge Number"), "102");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(fetchMock).toHaveBeenCalledWith(
        "POST",
        "/con/5/attendee",
        expect.objectContaining({ eligibleForPrizes: false }),
        "tok"
      );
    });

    it("can't be changed by a read-only viewer", async () => {
      mockPermissions({ superAdmin: false });
      render(
        <AttendeeModal attendeeIn={makeAttendee()} disclosure={openDisclosure().disclosure} />
      );
      expect(await checkbox()).toBeDisabled();
    });
  });

  describe("linked user", () => {
    const ada = { id: 7, email: "ada@example.com", name: "Ada Lovelace" };
    const grace = { id: 8, email: "grace@example.com", name: "Grace Hopper" };

    // Route mocked requests by URL: searches return `results`; everything else
    // (the attendee PUT, the link PUT) succeeds unless overridden.
    function routeFetch(
      results: unknown[],
      link: { ok: boolean; status?: number; body?: unknown } = { ok: true }
    ) {
      fetchMock.mockImplementation((method: string, url: string) => {
        if (url.includes("/userSearch")) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve(results) });
        }
        if (url.endsWith("/user")) {
          return Promise.resolve({
            ok: link.ok,
            status: link.status ?? 200,
            text: () => Promise.resolve(JSON.stringify(link.body ?? {})),
          });
        }
        return Promise.resolve({ ok: true });
      });
    }

    const linkCalls = () =>
      fetchMock.mock.calls.filter(([, url]) => String(url).endsWith("/user"));

    it("labels an account with its name and email, or just the email", () => {
      expect(userLabel(ada)).toBe("Ada Lovelace (ada@example.com)");
      expect(userLabel({ ...ada, name: null })).toBe("ada@example.com");
    });

    it("shows the attendee's linked user", async () => {
      routeFetch([]);
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ userId: 7, user: ada })}
          disclosure={openDisclosure().disclosure}
        />
      );
      expect(
        await screen.findByDisplayValue("Ada Lovelace (ada@example.com)")
      ).toBeInTheDocument();
    });

    it("is not offered when creating an attendee", async () => {
      render(<AttendeeModal conventionId={5} disclosure={openDisclosure().disclosure} />);
      await screen.findByText("Attendee Editor - New Attendee");
      expect(screen.queryByRole("combobox", { name: "Linked User" })).not.toBeInTheDocument();
    });

    it("searches by what was typed and links the chosen account on save", async () => {
      routeFetch([grace]);
      const { disclosure, onClose } = openDisclosure();
      const onSaved = jest.fn();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ id: 55, conventionId: 5 })}
          disclosure={disclosure}
          onSaved={onSaved}
        />
      );

      const input = await screen.findByRole("combobox", { name: "Linked User" });
      await userEvent.type(input, "grace hop");

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "GET",
          "/con/5/userSearch?search=grace%20hop",
          null,
          "tok",
          expect.any(AbortSignal)
        )
      );
      await userEvent.click(
        await within(await screen.findByRole("listbox")).findByText(
          "Grace Hopper (grace@example.com)"
        )
      );
      expect(input).toHaveValue("Grace Hopper (grace@example.com)");

      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "PUT",
          "/con/5/attendee/55/user",
          { userId: 8 },
          "tok"
        )
      );
      await waitFor(() =>
        expect(onSaved).toHaveBeenCalledWith(
          expect.objectContaining({ userId: 8, user: grace })
        )
      );
      expect(onClose).toHaveBeenCalled();
    });

    it("does not search for fewer than 3 characters", async () => {
      routeFetch([grace]);
      render(
        <AttendeeModal attendeeIn={makeAttendee()} disclosure={openDisclosure().disclosure} />
      );
      await userEvent.type(
        await screen.findByRole("combobox", { name: "Linked User" }),
        "gr"
      );
      // Past the debounce.
      await new Promise((r) => setTimeout(r, 400));
      expect(
        fetchMock.mock.calls.some(([, url]) => String(url).includes("/userSearch"))
      ).toBe(false);
    });

    it("stops searching, offering no one, when the search fails", async () => {
      fetchMock.mockRejectedValue(new Error("offline"));
      render(
        <AttendeeModal attendeeIn={makeAttendee()} disclosure={openDisclosure().disclosure} />
      );
      await userEvent.type(
        await screen.findByRole("combobox", { name: "Linked User" }),
        "grace"
      );
      expect(await screen.findByText("Searching…")).toBeInTheDocument();
      expect(await screen.findByText("No matching users")).toBeInTheDocument();
    });

    it("unlinks when the text is cleared", async () => {
      routeFetch([]);
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ id: 55, conventionId: 5, userId: 7, user: ada })}
          disclosure={openDisclosure().disclosure}
        />
      );
      await userEvent.clear(
        await screen.findByDisplayValue("Ada Lovelace (ada@example.com)")
      );
      // Leave the field, closing its menu, as clicking Save does in a browser.
      await userEvent.tab();
      expect(
        screen.getByRole("combobox", { name: "Linked User" })
      ).toHaveValue("");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "PUT",
          "/con/5/attendee/55/user",
          { userId: null },
          "tok"
        )
      );
    });

    it("puts the linked user back over half-typed text when leaving the field", async () => {
      routeFetch([]);
      const { disclosure, onClose } = openDisclosure();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ userId: 7, user: ada })}
          disclosure={disclosure}
        />
      );
      const input = await screen.findByDisplayValue("Ada Lovelace (ada@example.com)");
      await userEvent.type(input, "{backspace}{backspace}{backspace}");
      await userEvent.tab();

      expect(input).toHaveValue("Ada Lovelace (ada@example.com)");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(linkCalls()).toHaveLength(0);
    });

    it("leaves the link alone when it wasn't changed", async () => {
      routeFetch([]);
      const { disclosure, onClose } = openDisclosure();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ userId: 7, user: ada })}
          disclosure={disclosure}
        />
      );
      await userEvent.click(await screen.findByRole("button", { name: "Save" }));
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(linkCalls()).toHaveLength(0);
    });

    it("keeps a linked user whose details weren't loaded when saving untouched", async () => {
      routeFetch([]);
      const { disclosure, onClose } = openDisclosure();
      render(
        <AttendeeModal attendeeIn={makeAttendee({ userId: 7 })} disclosure={disclosure} />
      );
      expect(await screen.findByDisplayValue("User #7")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(linkCalls()).toHaveLength(0);
    });

    it("stays open when the link is rejected", async () => {
      routeFetch([], {
        ok: false,
        status: 409,
        body: { message: "grace@example.com is already linked to badge #9 at this convention." },
      });
      const { disclosure, onClose } = openDisclosure();
      const onSaved = jest.fn();
      render(
        <AttendeeModal
          attendeeIn={makeAttendee({ userId: 7, user: ada })}
          disclosure={disclosure}
          onSaved={onSaved}
        />
      );
      await userEvent.clear(
        await screen.findByDisplayValue("Ada Lovelace (ada@example.com)")
      );
      // Leave the field, closing its menu, as clicking Save does in a browser.
      await userEvent.tab();
      expect(
        screen.getByRole("combobox", { name: "Linked User" })
      ).toHaveValue("");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(linkCalls()).toHaveLength(1));
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      // The admin's choice (here: no user) is kept for a retry.
      expect(
        screen.getByRole("combobox", { name: "Linked User" })
      ).toHaveValue("");
    });
  });
});

describe("AttendeeModal — creating", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mockPermissions({ superAdmin: true });
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <AttendeeModal
        conventionId={5}
        disclosure={{ ...openDisclosure().disclosure, isOpen: false }}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["the server rejects it", async () => ({ ok: false, status: 409 })],
    ["the network fails", () => Promise.reject(new Error("offline"))],
  ])("stays open, keeping what was typed, when %s", async (_, post) => {
    fetchMock.mockImplementation((method: string) =>
      method === "POST"
        ? post()
        : Promise.resolve({ ok: true, json: async () => [] })
    );
    const { disclosure, onClose } = openDisclosure();
    render(<AttendeeModal conventionId={5} disclosure={disclosure} />);

    await userEvent.type(await screen.findByLabelText("Badge Name"), "Grace");
    await userEvent.type(screen.getByLabelText("Badge Number"), "102");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "POST",
        "/con/5/attendee",
        expect.objectContaining({ badgeName: "Grace" }),
        "tok"
      )
    );
    // Let the failure settle before checking nothing closed.
    await act(async () => {});
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Badge Name")).toHaveValue("Grace");
  });
});

describe("AttendeeModal — editing details", () => {
  it("saves chosen pronouns", async () => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
    mockPermissions({ superAdmin: true });
    render(
      <AttendeeModal
        attendeeIn={makeAttendee()}
        pronounsIn={[{ id: 2, pronouns: "they/them" }]}
        disclosure={openDisclosure().disclosure}
      />
    );
    await userEvent.click(await screen.findByRole("button", { name: /Pronouns/ }));
    await userEvent.click(await screen.findByRole("option", { name: "they/them" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "PUT",
      "/attendee/1",
      expect.objectContaining({ pronounsId: 2 }),
      "tok"
    );
  });
});
