import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AttendeeImportCSVModal from "@/components/attendee/atttendee-import-csv-modal";
import frontendFetch from "@/utilities/frontendFetch";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import type { useDisclosure } from "@/utilities/useDisclosure";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastSaveError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const csv = new File(["badge,name\n1,Ada"], "attendees.csv", { type: "text/csv" });

function renderModal({ isOpen = true } = {}) {
  const onClose = jest.fn();
  const disclosure = { isOpen, onOpen: jest.fn(), onClose } as unknown as ReturnType<
    typeof useDisclosure
  >;
  render(<AttendeeImportCSVModal disclosure={disclosure} conventionId={5} />);
  return { onClose };
}

// The file input has no label, so it can only be found by name.
const fileInput = () =>
  document.querySelector<HTMLInputElement>('input[name="importFile"]')!;

async function importFile() {
  await screen.findByText("Import Attendees");
  await userEvent.upload(fileInput(), csv);
  await userEvent.click(screen.getByRole("button", { name: "Import" }));
}

describe("AttendeeImportCSVModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock.mockReset();
    // jsdom doesn't implement alert.
    jest.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it("renders nothing while closed", () => {
    renderModal({ isOpen: false });
    expect(screen.queryByText("Import Attendees")).not.toBeInTheDocument();
  });

  it("offers a sample CSV", async () => {
    renderModal();
    const link = await screen.findByRole("link", { name: "Download sample CSV" });
    expect(link).toHaveAttribute("href", "/samples/attendee-import.csv");
    expect(link).toHaveAttribute("download", "attendee-import.csv");
  });

  it("POSTs the chosen file as multipart form data, then closes", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    const { onClose } = renderModal();
    await importFile();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/con/5/importAttendeesCSV",
      expect.any(FormData),
      "tok",
      undefined,
      true
    );
    const sent = (fetchMock.mock.calls[0][2] as FormData).get("importCSV") as File;
    expect(sent.name).toBe("import.csv");
    expect(sent.size).toBe(csv.size);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining("in the background"));
    expect(toastSaveError).not.toHaveBeenCalled();
  });

  it("reports a rejected import and stays open", async () => {
    const response = { ok: false, status: 403 };
    fetchMock.mockResolvedValue(response);
    const { onClose } = renderModal();
    await importFile();

    await waitFor(() => expect(toastSaveError).toHaveBeenCalledWith(response));
    expect(onClose).not.toHaveBeenCalled();
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("reports a network failure and stays open", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const { onClose } = renderModal();
    await importFile();

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("sends nothing when no file is chosen", async () => {
    renderModal();
    const importButton = await screen.findByRole("button", { name: "Import" });
    expect(importButton).toBeDisabled();
    await userEvent.click(importButton);
    expect(window.alert).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing without a convention", async () => {
    const disclosure = {
      isOpen: true,
      onOpen: jest.fn(),
      onClose: jest.fn(),
    } as unknown as ReturnType<typeof useDisclosure>;
    render(<AttendeeImportCSVModal disclosure={disclosure} />);
    await importFile();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("closes from the Close button without importing", async () => {
    const { onClose } = renderModal();
    await screen.findByText("Import Attendees");
    await userEvent.click(screen.getByText("Close", { selector: "button" }));
    expect(onClose).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
