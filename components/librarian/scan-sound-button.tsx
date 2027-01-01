"use client";
import React, { useEffect, useState } from "react";
import { Button } from "@heroui/react";
import {
  getScanSoundTheme,
  playScanSound,
  preloadScanSounds,
  SCAN_SOUND_THEMES,
  setScanSoundTheme,
  ScanSoundTheme,
} from "@/utilities/scanSound";

const LABELS: Record<ScanSoundTheme, string> = {
  "0": "Scan Sound Off",
  "1": "Scan Sound 1",
  "2": "Scan Sound 2",
};

/** Switches between the scan sounds, playing one as a sample. */
export default function ScanSoundButton() {
  const [theme, setTheme] = useState<ScanSoundTheme>("0");

  // The choice is in localStorage, which the server render can't read.
  useEffect(() => {
    setTheme(getScanSoundTheme());
    preloadScanSounds();
  }, []);

  const onPress = () => {
    const next =
      SCAN_SOUND_THEMES[(SCAN_SOUND_THEMES.indexOf(theme) + 1) % SCAN_SOUND_THEMES.length];
    setScanSoundTheme(next);
    setTheme(next);
    preloadScanSounds();
    playScanSound("copy-found");
  };

  return (
    <Button variant="secondary" onPress={onPress}>
      {LABELS[theme]}
    </Button>
  );
}
