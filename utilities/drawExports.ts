import { DrawWin } from "@/types/models";
import { addLabels, printLabelPage } from "@/utilities/labelSheets";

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

const MAX_FONT_PT = 14;
const LABEL_CSS = `
.label {
  display: flex; flex-direction: column; justify-content: center; gap: 10pt;
  padding: 0 0.1in;
}
.line { white-space: nowrap; font-size: ${MAX_FONT_PT}pt; line-height: 1.15; }
.winner { color: blue; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;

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

  const elements = addLabels(doc, sorted.length);
  const labels = sorted.map(({ attendee, copy }, index) => {
    const label = elements[index];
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

/**
 * Opens the print dialog with a label per win, sorted by game, laid out for
 * Avery 6460 sheets. They have to be printed at 100% scale to line up.
 */
export function printWinnerLabels(wins: DrawWin[]) {
  printLabelPage({
    id: "winner-labels",
    title: "Winner labels",
    css: LABEL_CSS,
    fill: (doc) => fillLabelPage(doc, wins),
  });
}
