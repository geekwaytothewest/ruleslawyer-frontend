import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "@heroui/react";
import { SWRConfig } from "swr";
import LibrarianDesk from "@/components/librarian/librarian-desk";
import frontendFetch from "@/utilities/frontendFetch";
import { playScanSound } from "@/utilities/scanSound";
import { useAuth } from "@/utilities/swr/useAuth";

jest.mock("@heroui/react", () => ({
  ...jest.requireActual("@heroui/react"),
  toast: jest.fn(),
}));
jest.mock("@/utilities/swr/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/scanSound", () => ({
  ...jest.requireActual("@/utilities/scanSound"),
  playScanSound: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const refreshToken = jest.fn();

const ada = { id: 1, badgeName: "Ada", badgeNumber: "101" };
const azul = {
  id: 10,
  barcodeLabel: "42",
  game: { id: 1, name: "Azul", lastBGGSync: null },
  collection: { id: 2, name: "Main Library" },
};
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000 - 1000).toISOString();
const openCheckOut = (hours: number) => ({
  id: 50,
  checkOut: hoursAgo(hours),
  attendee: ada,
});
const loan = (hours: number) => ({ ...openCheckOut(hours), checkIn: null, copy: azul });

type Reply = { status?: number; body?: unknown };
const response = ({ status = 200, body = {} }: Reply) => ({
  ok: status < 400,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

// Replies by "METHOD path", with the path under /librarian/con/3.
function serve(replies: Record<string, Reply>) {
  fetchMock.mockImplementation(async (method: string, url: string) => {
    if (url === "/con/3") return response({ body: { id: 3, name: "Geekway" } });
    const path = url.replace("/librarian/con/3", "");
    return response(
      replies[`${method} ${path}`] ??
        (path.startsWith("/checkOuts/") ? { body: [] } : { status: 404 })
    );
  });
}

const calls = (method: string) => fetchMock.mock.calls.filter((c) => c[0] === method);

async function renderDesk() {
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <LibrarianDesk conventionId={3} />
    </SWRConfig>
  );
  return screen.findByLabelText("Copy ID");
}

describe("LibrarianDesk", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    (useAuth as jest.Mock).mockReturnValue({ data: { token: "tok" }, refreshToken });
  });

  it("turns away people who aren't librarians", async () => {
    serve({ "GET /checkOuts/recent": { status: 403 } });
    render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <LibrarianDesk conventionId={3} />
      </SWRConfig>
    );

    expect(await screen.findByText(/need to be a librarian/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Copy ID")).not.toBeInTheDocument();
  });

  it("lists recent and longest checkouts", async () => {
    serve({ "GET /checkOuts/longest": { body: [loan(5)] } });
    await renderDesk();

    const longest = screen.getByRole("region", { name: "Longest Checkouts" });
    expect(await within(longest).findByText("Azul (42)")).toBeInTheDocument();
    expect(within(longest).getByRole("img", { name: "Azul" }).getAttribute("src")).toMatch(
      /\/game\/1\/cover$/
    );
    expect(within(longest).getByText("Main Library")).toBeInTheDocument();
    expect(within(longest).getByText(/5h 0m · Ada \(101\)/)).toBeInTheDocument();
    expect(longest.querySelector("li")).toHaveClass("border-gwlightred");
    expect(
      within(screen.getByRole("region", { name: "Recent Checkouts" })).getByText(
        "No games are checked out."
      )
    ).toBeInTheDocument();
  });

  it("collapses a list from its header, without losing the scan field", async () => {
    serve({
      "GET /checkOuts/recent": { body: [loan(1)] },
      "GET /checkOuts/longest": { body: [loan(1)] },
    });
    const input = await renderDesk();
    const recent = screen.getByRole("region", { name: "Recent Checkouts" });
    const longest = screen.getByRole("region", { name: "Longest Checkouts" });
    await within(longest).findByText("Azul (42)");
    const header = within(recent).getByRole("button", { name: "Recent Checkouts" });
    expect(header).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(header);
    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(within(recent).queryByText("Azul (42)")).not.toBeInTheDocument();
    expect(within(longest).getByText("Azul (42)")).toBeInTheDocument();
    expect(input).toHaveFocus();

    await userEvent.click(header);
    expect(within(recent).getByText("Azul (42)")).toBeInTheDocument();
  });

  it("checks in a copy that is out when it is scanned", async () => {
    serve({
      "GET /copy/0042": { body: { ...azul, checkOuts: [openCheckOut(1)] } },
      "POST /copy/0042/checkIn": { status: 201, body: loan(1) },
    });
    const input = await renderDesk();
    expect(input).toHaveFocus();
    const loads = () => calls("GET").filter((c) => c[1].endsWith("/longest")).length;
    const before = loads();

    await userEvent.type(input, "0042{Enter}");

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith("Azul was checked in", {
        description: "Collection: Main Library",
        variant: "success",
      })
    );
    expect(playScanSound).toHaveBeenCalledWith("checked-in");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    await waitFor(() => expect(loads()).toBeGreaterThan(before));
  });

  it("checks out a copy that is in to the badge scanned next", async () => {
    serve({
      "GET /copy/42": { body: { ...azul, checkOuts: [] } },
      "POST /copy/42/checkOut": { status: 201, body: loan(0) },
    });
    await userEvent.type(await renderDesk(), "42{Enter}");

    const badge = await screen.findByLabelText("Attendee Badge #");
    await waitFor(() => expect(badge).toHaveFocus());
    expect(
      within(screen.getByRole("region", { name: "Check In / Out" }))
        .getByRole("img", { name: "Azul" })
        .getAttribute("src")
    ).toMatch(/\/game\/1\/cover$/);
    await userEvent.click(screen.getByLabelText("Override Limit"));
    await userEvent.type(badge, "101{Enter}");

    await waitFor(() => expect(screen.getByLabelText("Copy ID")).toHaveFocus());
    expect(calls("POST")).toEqual([
      ["POST", "/librarian/con/3/copy/42/checkOut", { badge: "101", overrideLimit: true }, "tok"],
    ]);
    expect(toast).toHaveBeenCalledWith("Azul was checked out", {
      description: "To Ada (101)",
      variant: "success",
    });
    expect((playScanSound as jest.Mock).mock.calls).toEqual([["copy-found"], ["checked-out"]]);
  });

  it("keeps the copy for another badge when a checkout is refused", async () => {
    serve({
      "GET /copy/42": { body: { ...azul, checkOuts: [] } },
      "POST /copy/42/checkOut": { status: 404, body: { message: "attendee not found" } },
    });
    await userEvent.type(await renderDesk(), "42{Enter}");
    const badge = await screen.findByLabelText("Attendee Badge #");
    await userEvent.type(badge, "999{Enter}");

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        "Unable to check out",
        expect.objectContaining({ description: "No attendee has that badge number." })
      )
    );
    expect(playScanSound).toHaveBeenLastCalledWith("error");
    expect(badge).toHaveValue("");

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Copy ID")).toHaveValue("");
  });

  it("clears an unknown copy for the next scan", async () => {
    serve({ "GET /copy/7": { status: 404, body: { message: "copy not found" } } });
    const input = await renderDesk();
    await userEvent.type(input, "7{Enter}");

    await waitFor(() => expect(toast).toHaveBeenCalled());
    await waitFor(() => expect(input).toHaveValue(""));
    expect(calls("POST")).toEqual([]);
  });

  it("gets a new token when the old one has expired", async () => {
    serve({});
    const input = await renderDesk();
    refreshToken.mockResolvedValue("new");
    fetchMock.mockImplementation(async (_method, url: string, _body, token) =>
      url.includes("/copy/")
        ? response(token === "new" ? { body: { ...azul, checkOuts: [] } } : { status: 401 })
        : response({ body: [] })
    );

    await userEvent.type(input, "42{Enter}");
    expect(await screen.findByLabelText("Attendee Badge #")).toBeInTheDocument();
  });

  it("searches copies, then gets ready for the next scan", async () => {
    serve({
      "GET /copies?search=Azul%20%26%20co": {
        body: [
          { ...azul, checkOuts: [openCheckOut(1)] },
          {
            ...azul,
            id: 11,
            barcodeLabel: "43",
            game: { id: 2, name: "Azul Duel", lastBGGSync: "2026-12-01" },
            checkOuts: [],
          },
        ],
      },
    });
    const copyInput = await renderDesk();
    const search = screen.getByLabelText("Copy ID or Title");
    await userEvent.type(search, "Azul & co{Enter}");

    expect(await screen.findByText("Found 2 copies")).toBeInTheDocument();
    expect(screen.getByText(/^Borrowed .* by Ada$/)).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Azul" }).getAttribute("src")).toMatch(
      /\/game\/1\/cover$/
    );
    expect(screen.getByRole("img", { name: "Azul Duel" }).getAttribute("src")).toMatch(
      /\/game\/2\/cover\?v=2026-12-01$/
    );
    expect(search).toHaveValue("");
    expect(copyInput).toHaveFocus();
  });
});
