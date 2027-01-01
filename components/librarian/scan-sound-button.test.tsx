import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ScanSoundButton from "@/components/librarian/scan-sound-button";
import { playScanSound } from "@/utilities/scanSound";

jest.mock("@/utilities/scanSound", () => ({
  ...jest.requireActual("@/utilities/scanSound"),
  playScanSound: jest.fn(),
  preloadScanSounds: jest.fn(),
}));

describe("ScanSoundButton", () => {
  beforeEach(() => localStorage.clear());

  it("switches through the sounds, playing and remembering each", async () => {
    render(<ScanSoundButton />);
    const button = screen.getByRole("button", { name: "Scan Sound Off" });

    for (const [label, stored] of [
      ["Scan Sound 1", "1"],
      ["Scan Sound 2", "2"],
      ["Scan Sound Off", "0"],
    ]) {
      await userEvent.click(button);
      expect(button).toHaveTextContent(label);
      expect(localStorage.getItem("scanSound")).toBe(stored);
    }
    expect(playScanSound).toHaveBeenCalledTimes(3);
  });

  it("starts with this browser's last choice", () => {
    localStorage.setItem("scanSound", "2");
    render(<ScanSoundButton />);
    expect(screen.getByRole("button", { name: "Scan Sound 2" })).toBeInTheDocument();
  });
});
