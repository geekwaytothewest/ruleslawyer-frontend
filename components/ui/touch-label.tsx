import clsx from "clsx";
import type { ReactNode } from "react";

/**
 * Visible text for an icon-only control, shown only on touch devices, where
 * hover tooltips can't be reached. Hidden from assistive tech because the
 * control already has an aria-label; keep this text a substring of that
 * aria-label so voice control users can say what they see.
 */
export function TouchLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={clsx("hidden pointer-coarse:inline", className ?? "text-sm")}
    >
      {children}
    </span>
  );
}

/** Lays out a control's icon and TouchLabel as a finger-sized row on touch. */
export const touchTargetClass =
  "pointer-coarse:inline-flex pointer-coarse:items-center pointer-coarse:gap-1 pointer-coarse:min-h-11";
