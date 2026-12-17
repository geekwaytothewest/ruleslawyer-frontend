"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface AutoRefreshProps {
  intervalMs?: number;
}

// Re-runs the current page's server render on an interval so server-fetched
// data stays current. Unlike a reload, client state in the page (e.g. a
// checkout card's running timer) is kept.
export default function AutoRefresh({ intervalMs = 60_000 }: AutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    const interval = setInterval(() => {
      // Skip tabs nobody is looking at, so pages left open in the background
      // don't keep hitting the backend.
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, intervalMs);
    return () => clearInterval(interval);
  }, [router, intervalMs]);

  return null;
}
