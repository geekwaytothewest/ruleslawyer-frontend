import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PrintLabelsModal from "@/components/copy/print-labels-modal";
import frontendFetch from "@/utilities/frontendFetch";
import { printCopyLabels } from "@/utilities/copyLabels";
import { useDisclosure } from "@/utilities/useDisclosure";

jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "tok" } }),
}));
jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/copyLabels", () => ({
  ...jest.requireActual("@/utilities/copyLabels"),
  printCopyLabels: jest.fn(),
}));

const fetchMock = frontendFetch as jest.Mock;
const printMock = printCopyLabels as jest.Mock;

const disclosure = {
  isOpen: true,
  onOpen: jest.fn(),
  onClose: jest.fn(),
} as unknown as ReturnType<typeof useDisclosure>;

const copy = (barcodeLabel: string, collectionId: number, winnable = true) => ({
  barcode: `*${barcodeLabel.padStart(5, "0")}*`,
  barcodeLabel,
  collectionId,
  winnable,
  game: { name: "Root" },
});

const responses: Record<string, unknown> = {
  "/collection/1": {
    id: 1,
    allowWinning: true,
    prizeType: "PLAY_AND_WIN",
    conventions: [{ conventionId: 5 }, { conventionId: 6 }],
  },
  "/collection/2": { id: 2, allowWinning: false, prizeType: null, conventions: [] },
  "/con/5": { id: 5, name: "Geekway 2026", startDate: "2026-05-14" },
  "/con/6": { id: 6, name: "Geekway 2027", startDate: "2027-05-13" },
  "page=1": { games: [{ name: "Azul", copies: [copy("1", 1)] }], totalPages: 2 },
  "page=2": { games: [{ name: "Root", copies: [copy("2", 1)] }], totalPages: 2 },
};

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockImplementation(async (_method: string, url: string) => ({
    ok: true,
    json: async () => responses[url.match(/page=\d+/)?.[0] ?? url],
  }));
});

const print = async () =>
  userEvent.click(await screen.findByRole("button", { name: "Print" }));

it("prints copies from the chosen label, marked for their collection", async () => {
  render(
    <PrintLabelsModal
      title="Root"
      copies={[copy("1", 1), copy("2", 1, false), copy("3", 2)]}
      disclosure={disclosure}
    />
  );
  expect(await screen.findByText("3 labels on 1 sheet.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: "29" }));
  expect(screen.getByText("3 labels on 2 sheets.")).toBeInTheDocument();
  await print();

  expect(printMock).toHaveBeenCalledWith(
    [
      expect.objectContaining({ prizeType: "PLAY_AND_WIN", conventionName: "Geekway 2027" }),
      expect.objectContaining({ prizeType: null, conventionName: "Geekway 2027" }),
      expect.objectContaining({ prizeType: null, conventionName: undefined }),
    ],
    29
  );
});

it("loads every page of a collection", async () => {
  render(<PrintLabelsModal title="Main" collectionId={1} disclosure={disclosure} />);
  await screen.findByText("2 labels on 1 sheet.");
  await print();
  expect(printMock.mock.calls[0][0].map((c: { game: { name: string } }) => c.game.name)).toEqual([
    "Azul",
    "Root",
  ]);
});

it("lists copies it can't print", async () => {
  render(<PrintLabelsModal title="Root" copies={[copy("a-1", 2)]} disclosure={disclosure} />);
  expect(await screen.findByText("Root (a-1)")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
});

it("says when loading fails", async () => {
  fetchMock.mockResolvedValue({ ok: false });
  render(<PrintLabelsModal title="Main" collectionId={1} disclosure={disclosure} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load");
  expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
});
