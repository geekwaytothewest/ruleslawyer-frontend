import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AttendeeSyncTabletopEventsModal from "@/components/attendee/atttendee-sync-tabletop-events-modal";
import frontendFetch from "@/utilities/frontendFetch";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import { useDisclosure } from "@/utilities/useDisclosure";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastSaveError: jest.fn(),
  toastNetworkError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;

function setup(props: { isOpen?: boolean; conventionId?: number } = { conventionId: 5 }) {
  const onClose = jest.fn();
  const disclosure = {
    isOpen: props.isOpen ?? true,
    onOpen: jest.fn(),
    onClose,
  } as unknown as ReturnType<
    typeof useDisclosure
  >;
  const { container } = render(
    <AttendeeSyncTabletopEventsModal disclosure={disclosure} conventionId={props.conventionId} />
  );
  return { onClose, container };
}

const sync = () =>
  userEvent.click(screen.getByRole("button", { name: "Sync with TTE" }));

describe("AttendeeSyncTabletopEventsModal", () => {
  beforeEach(() => jest.resetAllMocks());

  it("renders nothing while closed", () => {
    expect(setup({ isOpen: false }).container).toBeEmptyDOMElement();
  });

  it("sends the entered credentials to the convention's sync endpoint, then closes", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    const { onClose } = setup();

    await userEvent.type(screen.getByLabelText("User Name"), "ada");
    await userEvent.type(screen.getByLabelText("Password"), "secret");
    await userEvent.type(screen.getByLabelText("API Key"), "key-1");
    await sync();

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/con/5/syncTabletopEventsAttendees",
      { userName: "ada", password: "secret", apiKey: "key-1" },
      "tok"
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("masks the password and API key", () => {
    setup();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("API Key")).toHaveAttribute("type", "password");
  });

  it("reports a rejected sync and stays open", async () => {
    const rejection = { ok: false, status: 403 };
    fetchMock.mockResolvedValue(rejection);
    const { onClose } = setup();
    await sync();

    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(rejection));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("reports a network failure and stays open", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const { onClose } = setup();
    await sync();

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sends nothing without a convention", async () => {
    setup({});
    await sync();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("closes without syncing when Close is pressed", async () => {
    const { onClose } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
