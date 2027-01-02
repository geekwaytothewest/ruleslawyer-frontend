// Avery 6460: US Letter, 3 columns of 10 labels, each 2 5/8" by 1".
export const LABEL_COLUMNS = 3;
export const LABELS_PER_SHEET = 30;

const SHEET_CSS = `
@page { size: 8.5in 11in; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: black; }
.sheet {
  display: grid; width: 8.5in; height: 11in; overflow: hidden;
  padding: 0.5in 0.1875in; column-gap: 0.125in;
  grid-template-columns: repeat(3, 2.625in); grid-template-rows: repeat(10, 1in);
}
.sheet:not(:last-child) { break-after: page; }
.label { min-width: 0; overflow: hidden; }
`;

/**
 * Adds empty labels to a page, on as many sheets as they need. The first goes
 * in position `startAt`, counting from 1 across each row, to use up a sheet
 * that already has labels missing.
 */
export function addLabels(doc: Document, count: number, startAt = 1) {
  const skipped = startAt - 1;
  let sheet: HTMLElement | undefined;

  return Array.from({ length: count }, (_, index) => {
    const position = (skipped + index) % LABELS_PER_SHEET;
    if (!sheet || position === 0) {
      sheet = doc.createElement("section");
      sheet.className = "sheet";
      doc.body.append(sheet);
    }
    const label = doc.createElement("div");
    label.className = "label";
    // Place every label, since skipped positions have no element.
    label.style.gridRowStart = String(Math.floor(position / LABEL_COLUMNS) + 1);
    label.style.gridColumnStart = String((position % LABEL_COLUMNS) + 1);
    sheet.append(label);
    return label;
  });
}

interface PrintOptions {
  /** The frame's id; printing again replaces it. */
  id: string;
  title: string;
  css: string;
  /** What the page starts with. It is loaded before `fill` is called. */
  html?: string;
  fill: (doc: Document) => void;
}

/**
 * Opens the print dialog with a page of labels for Avery 6460 sheets. They
 * have to be printed at 100% scale to line up.
 */
export function printLabelPage({ id, title, css, html = "", fill }: PrintOptions) {
  document.getElementById(id)?.remove();

  // A page of its own, so none of the app is printed. It is off screen rather
  // than hidden, because the text has to be laid out to be measured.
  const frame = document.createElement("iframe");
  frame.id = id;
  frame.title = title;
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:8.5in;height:11in;border:0";
  frame.srcdoc = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${SHEET_CSS}${css}</style></head><body>${html}</body></html>`;
  frame.onload = () => {
    const view = frame.contentWindow;
    if (!view) return;
    fill(view.document);
    view.addEventListener("afterprint", () => setTimeout(() => frame.remove()));
    view.print();
  };
  document.body.appendChild(frame);
}
