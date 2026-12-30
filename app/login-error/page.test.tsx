import { render, screen } from "@testing-library/react";
import LoginErrorPage from "@/app/login-error/page";

it.each([
  ["/qr/ABC", "/auth/login?returnTo=%2Fqr%2FABC"],
  ["https://evil.test", "/auth/login?returnTo=%2Fdashboard%2Fplays"],
])("offers another try, for returnTo %s", async (returnTo, href) => {
  render(await LoginErrorPage({ searchParams: Promise.resolve({ returnTo }) }));

  expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute("href", href);
});
