// Barcodes are stored with Code 39's start and stop asterisks. These formats
// match what the attendee and copy imports save.

/** The barcode for a badge number. */
export function badgeBarcode(badgeNumber: string) {
  const number = badgeNumber.trim();
  return number ? `*${number}*` : "";
}

/** The barcode for the label printed on a copy. */
export function copyBarcode(barcodeLabel: string) {
  const label = barcodeLabel.trim();
  return label ? `*${label.padStart(5, "0")}*` : "";
}

// Older records were padded differently, or saved without the asterisks.
const bare = (code: string) =>
  code.trim().replace(/^\*|\*$/g, "").replace(/^0+(?=.)/, "");

/**
 * The barcode after the number it is made from is edited. One that was blank or
 * made from the old number follows the new one; any other was set by hand, so
 * it is kept.
 */
export function followBarcode(
  barcode: string,
  oldNumber: string,
  newNumber: string,
  toBarcode: (number: string) => string
) {
  return barcode.trim() === "" || bare(barcode) === bare(oldNumber)
    ? toBarcode(newNumber)
    : barcode;
}
