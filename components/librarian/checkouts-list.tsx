"use client";
import React, { useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import clsx from "clsx";
import { FaChevronDown, FaChevronRight } from "react-icons/fa6";
import GameCover from "@/components/game/game-cover";
import { formatDuration } from "@/utilities/formatTime";
import { LibrarianCheckOut } from "@/types/models";

const HOUR_MS = 60 * 60 * 1000;

// How long a game has been out, longest first.
const LEVELS = [
  { hours: 5, label: "≥ 5h", border: "border-gwlightred", background: "bg-gwlightred" },
  { hours: 3, label: "≥ 3h", border: "border-yellow-400", background: "bg-yellow-400" },
  { hours: 0, label: "< 3h", border: "border-gwgreen", background: "bg-gwgreen" },
];

/** What the colors in the lists mean. */
export function CheckOutsLegend() {
  return (
    <ul aria-label="Time out" className="flex flex-wrap gap-x-6 gap-y-1">
      {[...LEVELS].reverse().map(({ label, background }) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className={clsx("size-3 rounded-sm", background)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

interface CheckOutsListProps {
  title: string;
  /** Undefined until loaded. */
  checkOuts?: LibrarianCheckOut[];
  hasError: boolean;
}

export default function CheckOutsList({ title, checkOuts, hasError }: CheckOutsListProps) {
  // The list only changes when a game goes out or comes back, so tick once a
  // minute to keep the times current.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const [isOpen, setOpen] = useState(true);
  const Chevron = isOpen ? FaChevronDown : FaChevronRight;

  const headingId = title.toLowerCase().replace(/\W+/g, "-");

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-2">
        <button
          type="button"
          aria-expanded={isOpen}
          // Clicking leaves the focus where it is, in the field being scanned
          // into, so that the next scan isn't lost.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpen((open) => !open)}
          className="flex w-full items-center gap-2 text-left hover:cursor-pointer hover:text-gwgreen pointer-coarse:min-h-11"
        >
          <Chevron aria-hidden="true" className="size-4 shrink-0" />
          {title}
        </button>
      </h2>

      {isOpen && (
        <>
          {hasError && (
            <p className="mb-2 text-gwlightred">
              {checkOuts
                ? "This list may be out of date. Trying again..."
                : "This list couldn't be loaded. Trying again..."}
            </p>
          )}

          {!checkOuts ? (
            !hasError && <Spinner aria-label={`Loading ${title}`} />
          ) : checkOuts.length === 0 ? (
            <p>No games are checked out.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {checkOuts.map((c) => {
                const elapsed = now - new Date(c.checkOut).getTime();
                const level =
                  LEVELS.find(({ hours }) => elapsed >= hours * HOUR_MS) ??
                  LEVELS[LEVELS.length - 1];
                return (
                  <li key={c.id} className={clsx("flex items-center gap-3 border-l-4 bg-gwdarkblue px-3 py-2", level.border)}>
                    <div className="w-16 shrink-0">
                      <GameCover game={c.copy?.game} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold">
                        {c.copy ? `${c.copy.game.name} (${c.copy.barcodeLabel})` : "[unknown game]"}
                      </p>
                      {c.copy && <p className="text-sm text-gwlightblue">{c.copy.collection.name}</p>}
                      <p>
                        {formatDuration(elapsed)} &middot; {c.attendee.badgeName} ({c.attendee.badgeNumber})
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
