import { copyScanCode } from "@/utilities/barcodes";
import { addLabels, printLabelPage } from "@/utilities/labelSheets";
import type { DrawType } from "@/types/models";

/** What a copy's label is made from. */
export interface LabelCopy {
  barcode: string;
  barcodeLabel: string;
  game: { name: string };
  /** What the copy is a prize for, if anything. */
  prizeType?: DrawType | null;
  conventionName?: string;
}

const PRIZE_TEXT: Record<DrawType, string> = {
  PLAY_AND_WIN: "Play and Win",
  DOOR_PRIZES: "Door Prize",
};

const compare = new Intl.Collator("en", { numeric: true }).compare;

// Code 39: each character is 5 bars and the 4 spaces between them, in order,
// where 1 is wide and 0 is narrow.
const CODE39: Record<string, string> = {
  "0": "000110100", "1": "100100001", "2": "001100001", "3": "101100000",
  "4": "000110001", "5": "100110000", "6": "001110000", "7": "000100101",
  "8": "100100100", "9": "001100100", A: "100001001", B: "001001001",
  C: "101001000", D: "000011001", E: "100011000", F: "001011000",
  G: "000001101", H: "100001100", I: "001001100", J: "000011100",
  K: "100000011", L: "001000011", M: "101000010", N: "000010011",
  O: "100010010", P: "001010010", Q: "000000111", R: "100000110",
  S: "001000110", T: "000010110", U: "110000001", V: "011000001",
  W: "111000000", X: "010010001", Y: "110010000", Z: "011010000",
  "-": "010000101", ".": "110000100", " ": "011000100", $: "010101000",
  "/": "010100010", "+": "010001010", "%": "000101010", "*": "010010100",
};

// Bar widths in dots of a 300 dpi printer, so they print evenly: the largest
// that fits is used. The narrowest is as fine as handheld scanners can read.
const DPI = 300;
const BAR_WIDTHS = [
  { narrow: 4, wide: 10 },
  { narrow: 3, wide: 8 },
  { narrow: 2, wide: 5 },
];
// Scanners need blank space this many narrow bars wide on both sides.
const QUIET_BARS = 10;
const BARCODE_WIDTH_IN = 1.8;

/** The bars for a code, in dots, or null if it can't be printed as Code 39. */
export function code39(code: string) {
  if (!code || [...code].some((c) => c === "*" || !CODE39[c])) return null;

  for (const { narrow, wide } of BAR_WIDTHS) {
    const bars: { x: number; width: number }[] = [];
    let x = QUIET_BARS * narrow;
    for (const character of `*${code}*`) {
      [...CODE39[character]].forEach((element, index) => {
        const width = element === "1" ? wide : narrow;
        if (index % 2 === 0) bars.push({ x, width });
        x += width;
      });
      x += narrow; // the gap between characters
    }
    const width = x - narrow + QUIET_BARS * narrow;
    if (width <= BARCODE_WIDTH_IN * DPI) return { bars, width };
  }
  return null;
}

/** Whether a copy's barcode can be printed on a label. */
export const canPrintLabel = (copy: LabelCopy) =>
  code39(copyScanCode(copy)) !== null;

// Long names get smaller, then are cut off after two lines.
const NAME_SIZES_PT = [9.5, 8.5, 7.5, 6.5];

const LABEL_CSS = `
.logo-preload { display: none; }
.label { display: flex; align-items: center; gap: 0.05in; padding: 0.04in 0.08in; }
.logo { flex: none; width: 0.6in; height: 0.75in; object-fit: contain; }
.text {
  display: flex; flex: none; flex-direction: column; align-items: center;
  justify-content: center; gap: 0.02in; width: ${BARCODE_WIDTH_IN}in; text-align: center;
}
.name {
  width: 100%; max-height: 2.3em; overflow: hidden; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  font-size: ${NAME_SIZES_PT[0]}pt; font-weight: bold; line-height: 1.15;
}
.barcode { display: block; flex: none; height: 0.3in; }
.details {
  display: flex; justify-content: center; align-items: baseline; gap: 0.1in;
  max-width: 100%; white-space: nowrap; font-size: 9pt; line-height: 1;
}
.prize { font-size: 8pt; font-weight: bold; }
.convention {
  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 7pt; line-height: 1.15;
}
`;

const SVG = "http://www.w3.org/2000/svg";

function barcodeSvg(doc: Document, code: string) {
  const { bars, width } = code39(code)!;
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("class", "barcode");
  svg.setAttribute("viewBox", `0 0 ${width} 1`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.style.width = `${width / DPI}in`;
  const path = doc.createElementNS(SVG, "path");
  path.setAttribute(
    "d",
    bars.map((bar) => `M${bar.x} 0h${bar.width}v1h-${bar.width}z`).join("")
  );
  svg.append(path);
  return svg;
}

function fillLabelPage(
  doc: Document,
  copies: LabelCopy[],
  logo: string,
  startAt: number
) {
  const sorted = [...copies].sort(
    (a, b) =>
      compare(a.game.name, b.game.name) ||
      compare(a.barcodeLabel, b.barcodeLabel)
  );

  const labels = addLabels(doc, sorted.length, startAt);
  let names = sorted.map((copy, index) => {
    const image = doc.createElement("img");
    image.className = "logo";
    image.alt = "";
    image.src = logo;

    const add = (parent: HTMLElement, className: string, content = "") => {
      const element = doc.createElement("div");
      element.className = className;
      element.textContent = content;
      parent.append(element);
      return element;
    };
    const text = doc.createElement("div");
    text.className = "text";
    const name = add(text, "name", copy.game.name);
    text.append(barcodeSvg(doc, copyScanCode(copy)));
    const details = add(text, "details");
    add(details, "number", copy.barcodeLabel);
    if (copy.prizeType) add(details, "prize", PRIZE_TEXT[copy.prizeType]);
    if (copy.conventionName) add(text, "convention", copy.conventionName);

    labels[index].append(image, text);
    return name;
  });

  // Measure every name before resizing any, to lay out once per size.
  for (const size of NAME_SIZES_PT.slice(1)) {
    names = names.filter((name) => name.scrollHeight > name.clientHeight + 1);
    names.forEach((name) => (name.style.fontSize = `${size}pt`));
  }
}

/**
 * Opens the print dialog with a barcode label per copy, sorted by game, laid
 * out for Avery 6460 sheets. Copies that `canPrintLabel` rejects are left out.
 * The first label goes in position `startAt` of the first sheet.
 */
export function printCopyLabels(copies: LabelCopy[], startAt = 1) {
  const logo = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/geekwaylogo.png`;
  printLabelPage({
    id: "copy-labels",
    title: "Copy labels",
    css: LABEL_CSS,
    // Printing doesn't wait for images added later, so load the logo first.
    html: `<img class="logo-preload" alt="" src="${logo}">`,
    fill: (doc) =>
      fillLabelPage(doc, copies.filter(canPrintLabel), logo, startAt),
  });
}
