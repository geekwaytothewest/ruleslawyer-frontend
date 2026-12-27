import { render, screen } from "@testing-library/react";
import PrivacyPage from "@/app/privacy/page";

describe("Privacy page", () => {
  it("shows the policy with its contact address", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy Policy" })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "geekway@geekway.com" })[0]
    ).toHaveAttribute("href", "mailto:geekway@geekway.com");
  });
});
