import { DrawWin } from "@/types/models";

const compare = new Intl.Collator("en", { numeric: true }).compare;

// Quote every value, and stop spreadsheets from running a name that starts
// like a formula.
function csvCell(value: string) {
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${text.replace(/"/g, '""')}"`;
}

// A few badges have no last name; those sort by their whole name.
const lastName = ({ attendee }: DrawWin) =>
  attendee.badgeLastName?.trim() || attendee.badgeName;

/** A draw's winners as CSV, sorted by last name. */
export function winnersCsv(wins: DrawWin[]) {
  const rows = [...wins]
    .sort(
      (a, b) =>
        compare(lastName(a), lastName(b)) ||
        compare(a.attendee.badgeName, b.attendee.badgeName) ||
        compare(a.attendee.badgeNumber, b.attendee.badgeNumber)
    )
    .map(({ attendee, copy }) => [
      attendee.badgeName,
      attendee.badgeLastName,
      attendee.badgeNumber,
      copy.game.name,
      copy.barcodeLabel,
    ]);
  return [["Winner", "Last Name", "Badge Number", "Game", "Copy"], ...rows]
    .map((row) => row.map(csvCell).join(",") + "\r\n")
    .join("");
}

export function downloadWinnersCsv(wins: DrawWin[], fileName: string) {
  // The byte order mark makes Excel read accented names as UTF-8.
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", winnersCsv(wins)], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Avery 6460: US Letter, 3 columns of 10 labels, each 2 5/8" by 1".
const LABELS_PER_SHEET = 30;
const MAX_FONT_PT = 14;
const LABEL_PAGE = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Winner labels</title><style>
@page { size: 8.5in 11in; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: black; }
.sheet {
  display: grid; width: 8.5in; height: 11in; overflow: hidden;
  padding: 0.5in 0.1875in; column-gap: 0.125in;
  grid-template-columns: repeat(3, 2.625in); grid-template-rows: repeat(10, 1in);
}
.sheet:not(:last-child) { break-after: page; }
.label {
  display: flex; flex-direction: column; justify-content: center; gap: 10pt;
  min-width: 0; padding: 0 0.1in; overflow: hidden;
}
.line { white-space: nowrap; font-size: ${MAX_FONT_PT}pt; line-height: 1.15; }
.winner { color: blue; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style></head><body></body></html>`;

function fillLabelPage(doc: Document, wins: DrawWin[]) {
  const sorted = [...wins].sort(
    (a, b) =>
      compare(a.copy.game.name, b.copy.game.name) ||
      compare(a.copy.barcodeLabel, b.copy.barcodeLabel)
  );

  const addLine = (label: HTMLElement, className: string, text: string) => {
    const line = doc.createElement("div");
    line.className = `line ${className}`;
    const span = doc.createElement("span");
    span.textContent = text;
    line.append(span);
    label.append(line);
    return line;
  };

  let sheet: HTMLElement | undefined;
  const labels = sorted.map(({ attendee, copy }, index) => {
    if (!sheet || index % LABELS_PER_SHEET === 0) {
      sheet = doc.createElement("section");
      sheet.className = "sheet";
      doc.body.append(sheet);
    }
    const label = doc.createElement("div");
    label.className = "label";
    sheet.append(label);
    return [
      addLine(
        label,
        "winner",
        `${attendee.badgeName} (${attendee.badgeNumber})`
      ),
      addLine(label, "game", `${copy.game.name} (${copy.barcodeLabel})`),
    ];
  });

  // Shrink text to fit its label, the game never larger than the winner.
  // Measure everything before resizing anything, to lay out only once.
  const sizes = labels.map((lines) =>
    lines.map((line) => {
      const width = line.firstElementChild!.getBoundingClientRect().width;
      const available = line.getBoundingClientRect().width * 0.98;
      return width > available ? (MAX_FONT_PT * available) / width : MAX_FONT_PT;
    })
  );
  labels.forEach(([winner, game], index) => {
    const [winnerSize, gameSize] = sizes[index];
    winner.style.fontSize = `${winnerSize}pt`;
    game.style.fontSize = `${Math.min(winnerSize, gameSize)}pt`;
  });
}

const FRAME_ID = "winner-labels";

/**
 * Opens the print dialog with a label per win, sorted by game, laid out for
 * Avery 6460 sheets. They have to be printed at 100% scale to line up.
 */
export function printWinnerLabels(wins: DrawWin[]) {
  document.getElementById(FRAME_ID)?.remove();

  // A page of its own, so none of the app is printed. It is off screen rather
  // than hidden, because the text has to be laid out to be measured.
  const frame = document.createElement("iframe");
  frame.id = FRAME_ID;
  frame.title = "Winner labels";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:8.5in;height:11in;border:0";
  frame.srcdoc = LABEL_PAGE;
  frame.onload = () => {
    const view = frame.contentWindow;
    if (!view) return;
    fillLabelPage(view.document, wins);
    view.addEventListener("afterprint", () => setTimeout(() => frame.remove()));
    view.print();
  };
  document.body.appendChild(frame);
}
