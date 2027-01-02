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

/**
 * What to encode in the barcode on a copy's label, without the start and stop
 * asterisks; scanners leave those out. The library desk finds a scan by the
 * stored barcode or the copy's label, ignoring zeroes in front of a number.
 */
export function copyScanCode(copy: { barcode: string; barcodeLabel: string }) {
  const label = copy.barcodeLabel.trim();
  const code = copy.barcode.trim().replace(/^\*|\*$/g, "");
  // The padding on other labels, such as 00A-1 for A-1, would stop a scan from
  // finding the copy.
  const isPaddedLabel = bare(code) === bare(label) && !/^[1-9]\d*$/.test(label);
  return !code || isPaddedLabel ? label : code;
}
