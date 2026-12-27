import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignIn } from "@/components/auth/signin";
import { SignUp } from "@/components/auth/signup";
import { SignOut } from "@/components/auth/signout-client";
import { loginUrl } from "@/components/auth/login-url";

// jsdom 26 makes window.location non-configurable, so the href assignment in
// these handlers can't be observed (it's silently swallowed). We still click to
// exercise the handler body — it must run without throwing — and spy on the
// URL builder (tested on its own in login-url.test.ts) to check the wiring.
jest.mock("@/components/auth/login-url", () => ({
  loginUrl: jest.fn(
    jest.requireActual("@/components/auth/login-url").loginUrl
  ),
}));

const loginUrlMock = loginUrl as jest.Mock;

beforeEach(() => loginUrlMock.mockClear());

describe("SignIn", () => {
  it("renders a sign-in control", () => {
    render(<SignIn />);
    expect(screen.getByText("Sign In")).toBeInTheDocument();
  });

  it("runs its navigation handler on click without throwing", async () => {
    render(<SignIn />);
    await userEvent.click(screen.getByRole("button"));
    // Button is still present afterwards; the handler executed cleanly.
    expect(screen.getByRole("button")).toBeInTheDocument();
  });

  it("returns to the dashboard by default", async () => {
    render(<SignIn />);
    await userEvent.click(screen.getByRole("button"));
    expect(loginUrlMock).toHaveBeenCalledWith("/dashboard");
  });

  it("passes a custom returnTo through to the login URL", async () => {
    render(<SignIn returnTo="/qr/ABC" />);
    await userEvent.click(screen.getByRole("button"));
    expect(loginUrlMock).toHaveBeenCalledWith("/qr/ABC");
  });
});

describe("SignUp", () => {
  it("renders a register control", () => {
    render(<SignUp />);
    expect(screen.getByText("Register")).toBeInTheDocument();
  });

  it("requests the signup screen, returning to the dashboard by default", async () => {
    render(<SignUp />);
    await userEvent.click(screen.getByRole("button"));
    expect(loginUrlMock).toHaveBeenCalledWith("/dashboard", { signup: true });
  });

  it("passes a custom returnTo through to the signup URL", async () => {
    render(<SignUp returnTo="/qr/ABC" />);
    await userEvent.click(screen.getByRole("button"));
    expect(loginUrlMock).toHaveBeenCalledWith("/qr/ABC", { signup: true });
  });
});

describe("SignOut", () => {
  it.each([false, true])(
    "clears play drafts, and nothing else (collapsed: %s)",
    async (collapsed) => {
      localStorage.setItem("play-draft:1", "[]");
      localStorage.setItem("play-draft:2", "[]");
      localStorage.setItem("other", "kept");
      render(<SignOut collapsed={collapsed} />);

      await userEvent.click(screen.getByRole("button", { name: "Sign Out" }));

      expect(Object.keys(localStorage)).toEqual(["other"]);
      localStorage.clear();
    }
  );

  it("shows the 'Sign Out' label when expanded", () => {
    render(<SignOut />);
    expect(screen.getByText("Sign Out")).toBeInTheDocument();
  });

  it("hides the label text when collapsed, except on touch", () => {
    render(<SignOut collapsed />);
    // The label is only shown on touch devices, but the button is still reachable by aria-label.
    expect(screen.getByText("Sign Out")).toHaveClass("hidden", "pointer-coarse:inline");
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeInTheDocument();
  });

  it("runs its navigation handler on click without throwing", async () => {
    render(<SignOut />);
    await userEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeInTheDocument();
  });
});
