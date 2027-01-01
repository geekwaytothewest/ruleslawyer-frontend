import { getScanSoundTheme, playScanSound, setScanSoundTheme } from "@/utilities/scanSound";

const play = jest.fn();
const AudioMock = jest.fn().mockImplementation(function () {
  return { play };
});

describe("scan sounds", () => {
  beforeEach(() => {
    localStorage.clear();
    play.mockReset().mockResolvedValue(undefined);
    AudioMock.mockClear();
    global.Audio = AudioMock as unknown as typeof Audio;
  });

  it.each([null, "9"])("is silent when %s is stored", (stored) => {
    if (stored) localStorage.setItem("scanSound", stored);
    expect(getScanSoundTheme()).toBe("0");
    playScanSound("error");
    expect(play).not.toHaveBeenCalled();
  });

  it("plays the chosen theme, loading each sound once", () => {
    setScanSoundTheme("2");
    playScanSound("checked-in");
    playScanSound("checked-in");
    expect(AudioMock.mock.calls).toEqual([["/sounds/2-checked-in.wav"]]);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("ignores a browser that won't play sound", () => {
    setScanSoundTheme("1");
    play.mockRejectedValue(new Error("NotAllowedError"));
    expect(() => playScanSound("error")).not.toThrow();
  });
});
