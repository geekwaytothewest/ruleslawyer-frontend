import {
  downloadWinnersCsv,
  printWinnerLabels,
  winnersCsv,
} from "@/utilities/drawExports";
import type { DrawWin } from "@/types/models";

const win = (
  id: number,
  badgeName: string,
  game: string,
  barcodeLabel = `C${id}`
): DrawWin => ({
  id,
  copy: { id, barcodeLabel, game: { id, name: game } },
  attendee: {
    id,
    badgeName,
    badgeLastName: badgeName.split(" ").slice(1).join(" "),
    badgeNumber: String(100 + id),
  },
});

describe("winnersCsv", () => {
  it("sorts by last name, then the whole name", () => {
    const names = ["Zed Adams", "Bo Young", "Cher", "Al Young", "Amy de Vries"];
    expect(
      winnersCsv(names.map((name, i) => win(i, name, "Root")))
        .trim()
        .split("\r\n")
        .slice(1)
        .map((row) => row.split(",")[0])
    ).toEqual(['"Zed Adams"', '"Cher"', '"Amy de Vries"', '"Al Young"', '"Bo Young"']);
  });

  it("escapes values", () => {
    expect(
      winnersCsv([
        win(1, "Zoë", 'The "Big" Game, 2nd Ed.'),
        win(2, "=SUM(A1)", "Root"),
        win(3, "Ada Lovelace", "Azul"),
      ]).split("\r\n")
    ).toEqual([
      '"Winner","Last Name","Badge Number","Game","Copy"',
      `"'=SUM(A1)","","102","Root","C2"`,
      '"Ada Lovelace","Lovelace","103","Azul","C3"',
      '"Zoë","","101","The ""Big"" Game, 2nd Ed.","C1"',
      "",
    ]);
  });
});

it("downloads the CSV under the given name", () => {
  const create = jest.fn((_: Blob) => "blob:csv");
  const revoke = jest.fn();
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  let name = "";
  const click = jest
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });

  downloadWinnersCsv([win(1, "Ada", "Azul")], "winners.csv");

  expect(name).toBe("winners.csv");
  expect(create.mock.calls[0][0].type).toMatch(/^text\/csv/);
  expect(revoke).toHaveBeenCalledWith("blob:csv");
  click.mockRestore();
});

describe("printWinnerLabels", () => {
  // Prints, and resolves with the labels' page once its print dialog opens.
  const print = (wins: DrawWin[]) =>
    new Promise<Window>((resolve) => {
      printWinnerLabels(wins);
      const frame = document.querySelector("iframe")!;
      const onload = frame.onload!;
      frame.onload = (event) => {
        const view = frame.contentWindow!;
        view.print = () => resolve(view);
        onload.call(frame, event);
      };
    });

  it("prints a label per win, sorted by game, then cleans up", async () => {
    const view = await print([
      win(1, "Zoë", "Root", "10"),
      win(2, "<b>Bo</b>", "Root", "9"),
      win(3, "Ada", "Azul"),
    ]);

    const labels = [...view.document.querySelectorAll(".label")].map((label) =>
      [...label.querySelectorAll(".line")].map((line) => line.textContent)
    );
    expect(labels).toEqual([
      ["Ada (103)", "Azul (C3)"],
      ["<b>Bo</b> (102)", "Root (9)"],
      ["Zoë (101)", "Root (10)"],
    ]);

    view.dispatchEvent(new Event("afterprint"));
    await new Promise((resolve) => setTimeout(resolve));
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("puts 30 labels on a sheet", async () => {
    const view = await print(
      Array.from({ length: 61 }, (_, i) => win(i, `P${i}`, "Root"))
    );
    const sheets = [...view.document.querySelectorAll(".sheet")];
    expect(sheets.map((sheet) => sheet.children.length)).toEqual([30, 30, 1]);
  });
});
