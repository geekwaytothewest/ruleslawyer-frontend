import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import RegistrationForm from "@/components/registration/registration-form";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import {
  toastNetworkError,
  toastRegistrationError,
} from "@/utilities/toastFetchError";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("@/utilities/swr/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/toastFetchError", () => ({
  toastNetworkError: jest.fn(),
  toastRegistrationError: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const useAuthMock = useAuth as jest.Mock;
const push = jest.fn();

async function fillAndSubmit(name: string, badgeNumber: string) {
  await userEvent.type(screen.getByLabelText(/Badge Name/), name);
  await userEvent.type(screen.getByLabelText(/Badge Number/), badgeNumber);
  await userEvent.click(screen.getByRole("button", { name: "Submit" }));
}

describe("RegistrationForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({ push });
    useAuthMock.mockReturnValue({
      data: { token: "tok", user: { email: "u@test.dev" } },
      status: "authenticated",
    });
  });

  it("shows the QR code read-only alongside the badge name and number fields", () => {
    render(<RegistrationForm qrCode="4WLCDW1RJ7SY" />);

    const qr = screen.getByLabelText(/QR Code/) as HTMLInputElement;
    expect(qr.value).toBe("4WLCDW1RJ7SY");
    expect(qr).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/Badge Name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Badge Number/)).toBeInTheDocument();
  });

  it("states the minimum age and links to the privacy policy", () => {
    render(<RegistrationForm qrCode="4WLCDW1RJ7SY" />);

    expect(screen.getByText(/13 or older/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy"
    );
  });

  it("POSTs the trimmed fields to /qr and forwards to your plays", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    render(<RegistrationForm qrCode="4WLCDW1RJ7SY" />);

    await fillAndSubmit("  Ada Lovelace ", " 42 ");

    expect(fetchMock).toHaveBeenCalledWith(
      "POST",
      "/qr",
      { qrCode: "4WLCDW1RJ7SY", name: "Ada Lovelace", badgeNumber: "42" },
      "tok"
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard/plays"));
  });

  it("toasts the server error, stays put, and re-enables submit on a failed response", async () => {
    const res = { ok: false, status: 404 };
    fetchMock.mockResolvedValue(res);
    render(<RegistrationForm qrCode="4WLCDW1RJ7SY" />);

    await fillAndSubmit("Ada", "42");

    await waitFor(() => expect(toastRegistrationError).toHaveBeenCalledWith(res));
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Submit" })).not.toBeDisabled();
  });

  it("toasts a network error and re-enables submit when the request fails", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    render(<RegistrationForm qrCode="4WLCDW1RJ7SY" />);

    await fillAndSubmit("Ada", "42");

    await waitFor(() => expect(toastNetworkError).toHaveBeenCalled());
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Submit" })).not.toBeDisabled();
  });

  it("disables submit until the access token has loaded", () => {
    useAuthMock.mockReturnValue({
      data: { token: undefined, user: { email: "u@test.dev" } },
      status: "authenticated",
    });
    render(<RegistrationForm qrCode="4WLCDW1RJ7SY" />);

    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });
});
