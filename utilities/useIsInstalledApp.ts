import { useSyncExternalStore } from "react";

const INSTALLED_QUERY = "(display-mode: standalone)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia?.(INSTALLED_QUERY);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

/**
 * Whether the site is running as an installed app (see app/manifest.ts). It has
 * no tabs, so phones open target="_blank" links in a browser laid over the app,
 * with a title bar and a close button.
 */
export const useIsInstalledApp = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(INSTALLED_QUERY).matches ?? false,
    () => false
  );
