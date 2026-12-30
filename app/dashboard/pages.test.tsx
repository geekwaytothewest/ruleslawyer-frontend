import { Suspense, type ComponentType } from "react";
import { act, render, screen } from "@testing-library/react";
import CollectionView from "@/app/dashboard/collection/[colId]/page";
import Conventions from "@/app/dashboard/conventions/page";
import Dashboard from "@/app/dashboard/page";
import PlayView from "@/app/dashboard/play/[playId]/page";
import OrgCollectionView from "@/app/dashboard/organization/[orgId]/collection/[colId]/page";
import OrgCollectionsView from "@/app/dashboard/organization/[orgId]/collections/page";
import ConAttendeesView from "@/app/dashboard/organization/[orgId]/convention/[conId]/attendees/page";
import ConView from "@/app/dashboard/organization/[orgId]/convention/[conId]/page";
import ConUsersView from "@/app/dashboard/organization/[orgId]/convention/[conId]/users/page";
import ConventionTypesView from "@/app/dashboard/organization/[orgId]/convention-types/page";
import OrgConventionsView from "@/app/dashboard/organization/[orgId]/conventions/page";
import OrgGameView from "@/app/dashboard/organization/[orgId]/games/page";
import OrgUserView from "@/app/dashboard/organization/[orgId]/users/page";
import backendFetch from "@/utilities/backendFetch";

// These pages only turn the URL into props for one component, which has its own
// suite. Stand-ins print the name and props they were given.
jest.mock("@/components/game/game-grid", () => mockComponent("GameGrid"));
jest.mock("@/components/play/play-entry-form", () => mockComponent("PlayEntryForm"));
jest.mock("@/components/collection/collection-grid", () => mockComponent("CollectionGrid"));
jest.mock("@/components/attendee/attendee-grid", () => mockComponent("AttendeeGrid"));
jest.mock("@/components/user/user-grid", () => mockComponent("UserGrid"));
jest.mock("@/components/convention/convention-info", () => mockComponent("ConventionInfo"));
jest.mock("@/components/convention/convention-list", () => mockComponent("ConventionList"));
jest.mock("@/components/convention-type/convention-type-grid", () =>
  mockComponent("ConventionTypeGrid")
);
jest.mock("@/utilities/backendFetch", () => jest.fn());

function mockComponent(name: string) {
  return {
    __esModule: true,
    default: (props: object) => (
      <output aria-label={name}>{JSON.stringify(props)}</output>
    ),
  };
}

const propsOf = async (name: string) =>
  JSON.parse((await screen.findByRole("status", { name })).textContent!);

// Client pages unwrap their params promise with use(), so they suspend first.
const renderClientPage = <P,>(
  Page: ComponentType<{ params: Promise<P> }>,
  params: P
) =>
  act(async () => {
    render(
      <Suspense>
        <Page params={Promise.resolve(params)} />
      </Suspense>
    );
  });

const org = { orgId: "7" };

describe("client pages pass the ids in their URL on as numbers", () => {
  it("collection", async () => {
    await renderClientPage(CollectionView, { colId: "3" });
    expect(await propsOf("GameGrid")).toEqual({ collectionId: 3, showHeader: true });
  });

  it("play", async () => {
    await renderClientPage(PlayView, { playId: "12" });
    expect(await propsOf("PlayEntryForm")).toEqual({ playId: 12 });
  });

  it("an organization's collection", async () => {
    await renderClientPage(OrgCollectionView, { ...org, colId: "3" });
    expect(await propsOf("GameGrid")).toEqual({ collectionId: 3, organizationId: 7 });
  });

  it("an organization's collections", async () => {
    await renderClientPage(OrgCollectionsView, org);
    expect(await propsOf("CollectionGrid")).toEqual({ organizationId: 7 });
  });

  it("a convention", async () => {
    await renderClientPage(ConView, { ...org, conId: "5" });
    expect(await propsOf("ConventionInfo")).toEqual({ id: 5 });
  });

  it("a convention's attendees", async () => {
    await renderClientPage(ConAttendeesView, { ...org, conId: "5" });
    expect(await propsOf("AttendeeGrid")).toEqual({ conventionId: 5, organizationId: 7 });
  });

  it("a convention's users", async () => {
    await renderClientPage(ConUsersView, { ...org, conId: "5" });
    expect(await propsOf("UserGrid")).toEqual({
      conventionId: 5,
      organizationId: 7,
      userType: "convention",
    });
  });
});

describe("server pages", () => {
  const params = Promise.resolve(org);

  it("redirects the dashboard to the plays tab", async () => {
    await expect(Dashboard()).rejects.toMatchObject({
      digest: expect.stringContaining(";/dashboard/plays;"),
    });
  });

  it("lists every convention", async () => {
    render(await Conventions());
    expect(await propsOf("ConventionList")).toEqual({});
  });

  it("lists an organization's conventions, loaded on the server", async () => {
    const cons = [{ id: 5, name: "Geekway 2026" }];
    (backendFetch as jest.Mock).mockResolvedValue({ json: async () => cons });
    render(await OrgConventionsView({ params }));

    expect(backendFetch).toHaveBeenCalledWith("GET", "/org/7/conventions");
    expect(await propsOf("ConventionList")).toEqual({
      conventionsIn: cons,
      organizationId: 7,
    });
  });

  it("lists an organization's games", async () => {
    render(await OrgGameView({ params }));
    expect(await propsOf("GameGrid")).toEqual({ organizationId: 7 });
  });

  it("lists an organization's convention types", async () => {
    render(await ConventionTypesView({ params }));
    expect(await propsOf("ConventionTypeGrid")).toEqual({ organizationId: 7 });
  });

  it("lists an organization's users", async () => {
    render(await OrgUserView({ params }));
    expect(await propsOf("UserGrid")).toEqual({
      organizationId: 7,
      userType: "organization",
    });
  });
});
