import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "@heroui/react";
import CheckinForm from "@/components/registration/checkin-form";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import {
  toastCheckinError,
  toastCheckinNetworkError,
} from "@/utilities/toastFetchError";

jest.mock("@heroui/react", () => ({
  ...jest.requireActual("@heroui/react"),
  toast: jest.fn(),
}));
jest.mock("@/utilities/swr/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastCheckinError: jest.fn(),
  toastCheckinNetworkError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const useAuthMock = useAuth as jest.Mock;
const refreshToken = jest.fn();

const checkedIn = {
  ok: true,
  status: 200,
  json: async () => ({ success: true, badgeName: "Ada Lovelace" }),
};

const numberField = () => screen.getByLabelText(/Badge Number/);
const button = () => screen.getByRole("button", { name: "Check In" });

async function fillAndSubmit() {
  await userEvent.type(numberField(), " 42 ");
  await userEvent.click(button());
}

describe("CheckinForm", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    useAuthMock.mockReturnValue({ data: { token: "tok" }, refreshToken });
  });

  it("checks the attendee in, then clears the form for the next person", async () => {
    fetchMock.mockResolvedValue(checkedIn);
    render(<CheckinForm conventionId={3} />);
    expect(screen.getAllByRole("textbox")).toEqual([numberField()]);

    await fillAndSubmit();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/con/3/checkIn",
      { badgeNumber: "42" },
      "tok"
    );
    await waitFor(() => expect(numberField()).toHaveValue(""));
    expect(numberField()).toHaveFocus();
    expect(toast).toHaveBeenCalledWith(
      "You're checked in!",
      expect.objectContaining({
        description: "Welcome, Ada Lovelace.",
        variant: "success",
      })
    );
  });

  it("retries with a new token when the old one has expired", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce(checkedIn);
    refreshToken.mockResolvedValue("new");
    render(<CheckinForm conventionId={3} />);

    await fillAndSubmit();

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(fetchMock.mock.calls.map((call) => call[3])).toEqual(["tok", "new"]);
    expect(toastCheckinError).not.toHaveBeenCalled();
  });

  it("checks in with the code from a scanned QR code", async () => {
    fetchMock.mockResolvedValue(checkedIn);
    render(<CheckinForm conventionId={3} />);

    // Scanners type the URL and press Enter.
    await userEvent.type(numberField(), "https://library.geekway.com/qr/A1B2C3D4E5F6{Enter}");

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/con/3/checkIn",
      { qrCode: "A1B2C3D4E5F6" },
      "tok"
    );
    await waitFor(() => expect(numberField()).toHaveValue(""));
  });

  it("replaces a failed entry with the next scan", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce(checkedIn);
    render(<CheckinForm conventionId={3} />);

    await fillAndSubmit();
    await waitFor(() => expect(button()).not.toBeDisabled());
    await userEvent.keyboard("https://library.geekway.com/qr/A1B2{Enter}");

    expect(fetchMock).toHaveBeenLastCalledWith("POST", "/con/3/checkIn", { qrCode: "A1B2" }, "tok");
  });

  it("keeps what was typed when nobody matches", async () => {
    const res = { ok: false, status: 404 };
    fetchMock.mockResolvedValue(res);
    render(<CheckinForm conventionId={3} />);

    await fillAndSubmit();

    await waitFor(() => expect(toastCheckinError).toHaveBeenCalledWith(res));
    expect(numberField()).toHaveValue(" 42 ");
    expect(button()).not.toBeDisabled();
    expect(toast).not.toHaveBeenCalled();
  });

  it("reports a network failure", async () => {
    fetchMock.mockRejectedValue(new Error("down"));
    render(<CheckinForm conventionId={3} />);

    await fillAndSubmit();

    await waitFor(() => expect(toastCheckinNetworkError).toHaveBeenCalled());
    expect(button()).not.toBeDisabled();
  });

  it("is disabled until the access token has loaded", () => {
    useAuthMock.mockReturnValue({ data: { token: undefined }, refreshToken });
    render(<CheckinForm conventionId={3} />);

    expect(button()).toBeDisabled();
  });
});
