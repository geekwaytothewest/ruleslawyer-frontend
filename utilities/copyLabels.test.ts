import { canPrintLabel, code39, LabelCopy, printCopyLabels } from "@/utilities/copyLabels";

const copy = (
  name: string,
  barcodeLabel: string,
  over: Partial<LabelCopy> = {}
): LabelCopy => ({
  barcode: `*${barcodeLabel.padStart(5, "0")}*`,
  barcodeLabel,
  game: { name },
  ...over,
});

// Prints, and resolves with the labels' page once its print dialog opens.
const print = (copies: LabelCopy[], startAt?: number) =>
  new Promise<Document>((resolve) => {
    printCopyLabels(copies, startAt);
    const frame = document.querySelector("iframe")!;
    const onload = frame.onload!;
    frame.onload = (event) => {
      const view = frame.contentWindow!;
      view.print = () => resolve(view.document);
      onload.call(frame, event);
    };
  });

const texts = (doc: Document, selector: string) =>
  [...doc.querySelectorAll(selector)].map((element) => element.textContent);

describe("code39", () => {
  it("draws five bars per character, with the start and stop characters", () => {
    expect(code39("00042")!.bars).toHaveLength(7 * 5);
  });

  it("uses finer bars for longer codes, until they don't fit", () => {
    const narrowest = (code: string) =>
      Math.min(...code39(code)!.bars.map((bar) => bar.width));
    expect(narrowest("00042")).toBe(4);
    expect(narrowest("12345678")).toBe(3);
    expect(code39("1".repeat(30))).toBeNull();
  });

  it.each(["", "a1", "É", "1*2"])("rejects %j", (code) => {
    expect(code39(code)).toBeNull();
  });
});

describe("printCopyLabels", () => {
  it("prints a label per copy, sorted by game then number", async () => {
    const doc = await print([
      copy("Root", "10"),
      copy("<b>Azul</b>", "7"),
      copy("Root", "9"),
    ]);
    expect(texts(doc, ".name")).toEqual(["<b>Azul</b>", "Root", "Root"]);
    expect(texts(doc, ".number")).toEqual(["7", "9", "10"]);
    expect(doc.querySelectorAll(".label svg.barcode")).toHaveLength(3);
    const logos = [...doc.querySelectorAll(".label img")];
    expect(logos.map((logo) => logo.getAttribute("src"))).toEqual(
      Array(3).fill("/geekwaylogo.png")
    );
  });

  it("marks prizes and names the convention", async () => {
    const doc = await print([
      copy("A", "1", { prizeType: "PLAY_AND_WIN", conventionName: "Geekway 2027" }),
      copy("B", "2", { prizeType: "DOOR_PRIZES" }),
      copy("C", "3", { prizeType: null }),
    ]);
    expect(texts(doc, ".prize")).toEqual(["Play and Win", "Door Prize"]);
    expect(texts(doc, ".convention")).toEqual(["Geekway 2027"]);
  });

  it("starts at the chosen label and continues on the next sheet", async () => {
    const doc = await print(
      Array.from({ length: 33 }, (_, i) => copy("Root", String(i + 1))),
      29
    );
    const sheets = [...doc.querySelectorAll(".sheet")];
    expect(sheets.map((sheet) => sheet.children.length)).toEqual([2, 30, 1]);
    const first = sheets[0].children[0] as HTMLElement;
    expect([first.style.gridRowStart, first.style.gridColumnStart]).toEqual(["10", "2"]);
  });

  it("leaves out copies whose barcode can't be printed", async () => {
    const bad = copy("Azul", "a-1");
    expect(canPrintLabel(bad)).toBe(false);
    expect(texts(await print([bad, copy("Root", "2")]), ".number")).toEqual(["2"]);
  });
});
