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

const nameField = () => screen.getByLabelText(/Badge Name/);
const numberField = () => screen.getByLabelText(/Badge Number/);
const button = () => screen.getByRole("button", { name: "Check In" });

async function fillAndSubmit() {
  await userEvent.type(nameField(), " Ada Lovelace ");
  await userEvent.type(numberField(), " 42 ");
  await userEvent.click(button());
}

describe("CheckinForm", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    useAuthMock.mockReturnValue({ data: { token: "tok" }, refreshToken });
  });

  it("checks the attendee in, then clears the form for the next person", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    render(<CheckinForm conventionId={3} />);
    expect(screen.queryByLabelText(/QR Code/)).not.toBeInTheDocument();

    await fillAndSubmit();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/con/3/checkIn",
      { name: "Ada Lovelace", badgeNumber: "42" },
      "tok"
    );
    await waitFor(() => expect(nameField()).toHaveValue(""));
    expect(numberField()).toHaveValue("");
    expect(nameField()).toHaveFocus();
    expect(toast).toHaveBeenCalledWith(
      "You're checked in!",
      expect.objectContaining({ variant: "success" })
    );
  });

  it("retries with a new token when the old one has expired", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    refreshToken.mockResolvedValue("new");
    render(<CheckinForm conventionId={3} />);

    await fillAndSubmit();

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(fetchMock.mock.calls.map((call) => call[3])).toEqual(["tok", "new"]);
    expect(toastCheckinError).not.toHaveBeenCalled();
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
