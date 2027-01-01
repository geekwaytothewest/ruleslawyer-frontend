// Sounds for the library desk, so staff can keep their eyes on the scanner.
// They are public/sounds/<theme>-<sound>.wav.

export const SCAN_SOUND_THEMES = ["0", "1", "2"] as const;
/** "0" is off; the others are two sets of sounds, to tell two desks apart. */
export type ScanSoundTheme = (typeof SCAN_SOUND_THEMES)[number];

const SOUNDS = ["copy-found", "checked-in", "checked-out", "error"] as const;
export type ScanSound = (typeof SOUNDS)[number];

// The choice is kept per browser, as each desk has its own.
const STORAGE_KEY = "scanSound";

const loaded = new Map<string, HTMLAudioElement>();

function load(theme: ScanSoundTheme, sound: ScanSound) {
  const url = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sounds/${theme}-${sound}.wav`;
  let audio = loaded.get(url);
  if (!audio) {
    audio = new Audio(url);
    audio.preload = "auto";
    loaded.set(url, audio);
  }
  return audio;
}

export function getScanSoundTheme(): ScanSoundTheme {
  const stored = localStorage.getItem(STORAGE_KEY);
  return SCAN_SOUND_THEMES.find((theme) => theme === stored) ?? "0";
}

export function setScanSoundTheme(theme: ScanSoundTheme) {
  localStorage.setItem(STORAGE_KEY, theme);
}

/** Fetch the chosen sounds ahead of time, so that the first isn't late. */
export function preloadScanSounds() {
  const theme = getScanSoundTheme();
  if (theme !== "0") SOUNDS.forEach((sound) => load(theme, sound));
}

export function playScanSound(sound: ScanSound) {
  const theme = getScanSoundTheme();
  if (theme === "0") return;
  const audio = load(theme, sound);
  // Start over if it is still playing from the last scan.
  audio.currentTime = 0;
  // Browsers may refuse to play sound; the toast says the same thing.
  audio.play().catch(() => {});
}
