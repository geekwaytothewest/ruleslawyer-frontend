import { render, screen } from "@testing-library/react";
import VerifyEmailPage from "@/app/verify-email/page";

const renderPage = async (params: Record<string, string> = {}) =>
  render(await VerifyEmailPage({ searchParams: Promise.resolve(params) }));

describe("Verify email page", () => {
  it("asks for verification and keeps the destination", async () => {
    await renderPage({ returnTo: "/qr/ABC" });

    expect(screen.getByRole("heading", { name: /verify your email/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /I've verified/ })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=%2Fqr%2FABC"
    );
    expect(screen.getByRole("link", { name: /different email/ })).toHaveAttribute(
      "href",
      "/auth/logout"
    );
  });

  it("confirms a link that worked", async () => {
    await renderPage({ success: "true" });

    expect(screen.getByRole("heading", { name: "Your email is verified" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to sign in" })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=%2Fdashboard%2Fplays"
    );
  });

  it("explains a link that failed, without echoing the message", async () => {
    await renderPage({ success: "false", message: "Injected text" });

    expect(screen.getByRole("heading", { name: "That link didn't work" })).toBeInTheDocument();
    expect(screen.queryByText(/Injected text/)).not.toBeInTheDocument();
  });
});
