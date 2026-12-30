"use client";
import React from "react";
import Link from "next/link";
import { buttonVariants } from "@heroui/react";
import GameCover from "../game/game-cover";
import { formatDateTime } from "@/utilities/formatTime";
import { PlayWithCheckOut } from "@/types/models";

interface PlayCardProps {
  play: PlayWithCheckOut;
  /** When set, the card shows an "Edit Play" button linking here. */
  editHref?: string;
}

function PlayCard({ play, editHref }: PlayCardProps) {
  const game = play.checkOut.copy?.game ?? null;
  const name = game?.name || "[unknown game]";

  return (
    <article
      aria-label={"Play of " + name}
      className="@container flex items-center border-2 border-gwblue w-full sm:w-100 sm:min-h-46 bg-gwdarkblue"
    >
      {/* On a phone, names don't fit beside the cover without wrapping, so the
          players go below it, across the whole card. This keys on the card's
          own width (a container query), not the screen's, because the
          sidebar's width varies. */}
      <div className="grid w-full grid-cols-[6rem_1fr] @sm:grid-cols-[7rem_1fr]">
        <div className="self-center p-3 @sm:row-span-2">
          <GameCover game={game} />
        </div>
        <div className="min-w-0 self-center pr-3 pt-3 wrap-break-word @max-sm:pb-3 @sm:self-end">
          <span className="font-bold">{name}</span>

          {/* When the session started: a play is recorded against its checkout. */}
          <div className="text-sm text-gwlightblue">
            <time dateTime={play.checkOut.checkOut}>
              {formatDateTime(play.checkOut.checkOut)}
            </time>
          </div>
        </div>

        <div className="min-w-0 pb-3 pr-3 @max-sm:col-span-2 @max-sm:pl-3 @sm:self-start @sm:pt-2">
          <ul aria-label="Players" className="flex flex-wrap gap-2">
            {play.checkOut.players.map((p) => (
              <li
                key={p.id}
                className="max-w-full rounded-2xl border-2 border-gwgreen px-3 py-1 text-sm wrap-break-word"
              >
                {p.attendee.badgeName || "[unknown player]"}
                {/* The viewer's own seat at the table. */}
                {p.attendeeId === play.attendeeId ? " (you)" : ""}
              </li>
            ))}
          </ul>

          {editHref ? (
            // The game in its accessible name tells apart the "Edit Play"
            // buttons on a page of cards.
            <Link
              href={editHref}
              aria-label={"Edit Play for " + name}
              className={
                buttonVariants({ variant: "secondary", size: "sm" }) + " mt-3"
              }
            >
              Edit Play
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default React.memo(PlayCard);
