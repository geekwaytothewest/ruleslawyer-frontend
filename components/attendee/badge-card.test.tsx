import { render, screen } from "@testing-library/react";
import BadgeCard from "@/components/attendee/badge-card";
import type { AttendeeWithConvention } from "@/types/models";

function makeBadge(
  over: Partial<AttendeeWithConvention> = {}
): AttendeeWithConvention {
  return {
    id: 1,
    conventionId: 5,
    convention: { id: 5, name: "Geekway to the West 2026" },
    badgeName: "Ada Lovelace",
    badgeFirstName: "Ada",
    badgeLastName: "Lovelace",
    legalName: "Augusta Ada King",
    userId: 9,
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
  };
}

describe("BadgeCard", () => {
  it("renders the convention name, badge number, badge name, and email", () => {
    render(<BadgeCard badge={makeBadge()} />);
    expect(screen.getByText("Geekway to the West 2026")).toBeInTheDocument();
    expect(screen.getByText("#101")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("ada@test.dev")).toBeInTheDocument();
  });

  it("labels the card with its convention and badge number", () => {
    render(<BadgeCard badge={makeBadge()} />);
    expect(
      screen.getByRole("article", { name: "Geekway to the West 2026 badge #101" })
    ).toBeInTheDocument();
  });

  it("shows the pronouns when the badge has them", () => {
    render(
      <BadgeCard
        badge={makeBadge({
          pronounsId: 3,
          pronouns: { id: 3, pronouns: "she/her" },
        })}
      />
    );
    expect(screen.getByText("she/her")).toBeInTheDocument();
  });

  it("leaves out the email line when the badge has none", () => {
    render(<BadgeCard badge={makeBadge({ email: null })} />);
    expect(screen.queryByText("ada@test.dev")).not.toBeInTheDocument();
  });

  it("has no admin actions", () => {
    render(<BadgeCard badge={makeBadge()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
