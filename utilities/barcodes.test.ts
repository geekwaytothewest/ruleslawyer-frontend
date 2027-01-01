import { badgeBarcode, copyBarcode, followBarcode } from "@/utilities/barcodes";

describe("barcodes", () => {
  it.each([
    ["2610042", "*2610042*"],
    [" 101 ", "*101*"],
    ["", ""],
  ])("makes badge number %j into %j", (number, barcode) => {
    expect(badgeBarcode(number)).toBe(barcode);
  });

  it.each([
    ["42", "*00042*"],
    ["123456", "*123456*"],
    ["", ""],
  ])("makes copy label %j into %j", (label, barcode) => {
    expect(copyBarcode(label)).toBe(barcode);
  });

  it.each([
    ["blank", "", "*00043*"],
    ["in the current format", "*00042*", "*00043*"],
    ["padded differently", "*000042*", "*00043*"],
    ["without asterisks", "42", "*00043*"],
    ["set by hand", "*99999*", "*99999*"],
  ])("follows a changed label from a barcode %s", (_, barcode, expected) => {
    expect(followBarcode(barcode, "42", "43", copyBarcode)).toBe(expected);
  });
});
