"use client";
import React from "react";
import GameCover from "../game/game-cover";
import { formatDateTime } from "@/utilities/formatTime";
import { PlayWithCheckOut } from "@/types/models";

interface PlayCardProps {
  play: PlayWithCheckOut;
}

function PlayCard({ play }: PlayCardProps) {
  const game = play.checkOut.copy?.game ?? null;
  const name = game?.name || "[unknown game]";

  return (
    <article
      aria-label={"Play of " + name}
      className="flex items-center border-2 border-gwblue w-full sm:w-100 min-h-46 bg-gwdarkblue"
    >
      <div className="flex-col p-3 w-40">
        <GameCover game={game} />
      </div>
      <div className="flex-col pr-3 py-3 w-full">
        <span className="font-bold">{name}</span>

        {/* When the session started: a play is recorded against its checkout. */}
        <div className="text-sm text-gwlightblue">
          <time dateTime={play.checkOut.checkOut}>
            {formatDateTime(play.checkOut.checkOut)}
          </time>
        </div>

        <ul aria-label="Players" className="flex flex-wrap gap-2 mt-2">
          {play.checkOut.players.map((p) => (
            <li
              key={p.id}
              className="rounded-full border-2 border-gwgreen px-3 py-1 text-sm"
            >
              {p.attendee.badgeName || "[unknown player]"}
              {/* The viewer's own seat at the table. */}
              {p.attendeeId === play.attendeeId ? " (you)" : ""}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export default React.memo(PlayCard);
