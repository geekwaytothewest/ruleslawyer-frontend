"use client";
import React, { useEffect, useState } from "react";
import GameCover from "../game/game-cover";
import { formatDateTime, formatDuration } from "@/utilities/formatTime";
import { CheckOutWithCopy } from "@/types/models";

const HOUR_MS = 60 * 60 * 1000;

interface CheckOutCardProps {
  checkOut: CheckOutWithCopy;
}

function CheckOutCard({ checkOut }: CheckOutCardProps) {
  const game = checkOut.copy?.game ?? null;
  const name = game?.name || "[unknown game]";
  const isOut = checkOut.checkIn === null;

  // While the copy is still out, tick once a minute so the elapsed time stays
  // current (the duration is shown to the minute).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isOut) return;
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, [isOut]);

  const elapsed = now - new Date(checkOut.checkOut).getTime();
  const elapsedColor =
    elapsed >= 3 * HOUR_MS
      ? "text-gwred"
      : elapsed >= 2 * HOUR_MS
        ? "text-yellow-400"
        : "text-gwgreen";

  return (
    <article
      aria-label={"Checkout of " + name}
      className="flex items-center border-2 border-gwblue w-full sm:w-110 min-h-46 bg-gwdarkblue"
    >
      <div className="flex-col p-3 w-40">
        <GameCover game={game} />
      </div>
      <div className="flex-col pr-3 py-3 w-full">
        <span className="font-bold">{name}</span>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 mt-2">
          <dt>Checked out</dt>
          <dd>
            <time dateTime={checkOut.checkOut}>
              {formatDateTime(checkOut.checkOut)}
            </time>
          </dd>

          {checkOut.checkIn !== null ? (
            <>
              <dt>Checked in</dt>
              <dd>
                <time dateTime={checkOut.checkIn}>
                  {formatDateTime(checkOut.checkIn)}
                </time>
              </dd>
            </>
          ) : (
            <>
              <dt>Out for</dt>
              <dd className={elapsedColor}>{formatDuration(elapsed)}</dd>
            </>
          )}
        </dl>
      </div>
    </article>
  );
}

export default React.memo(CheckOutCard);
