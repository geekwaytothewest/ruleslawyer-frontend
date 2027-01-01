"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@heroui/react";
import { FaClock, FaTriangleExclamation } from "react-icons/fa6";
import GameCover from "../game/game-cover";
import { detailsClass, labelClass, valueClass } from "@/components/checkout/checkout-details";
import { formatDateTime, formatDuration } from "@/utilities/formatTime";
import { CheckOutWithCopy } from "@/types/models";

const HOUR_MS = 60 * 60 * 1000;

interface CheckOutCardProps {
  checkOut: CheckOutWithCopy;
  /** When set, the card shows an "Enter Play" button linking here. */
  playHref?: string;
  /** When set, the button calls this instead of linking anywhere. */
  onEnterPlay?: () => void;
}

function CheckOutCard({ checkOut, playHref, onEnterPlay }: CheckOutCardProps) {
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
  // The icon tells the levels apart for people who can't by color.
  const { color: elapsedColor, Icon: ElapsedIcon } =
    elapsed >= 3 * HOUR_MS
      ? { color: "text-gwlightred", Icon: FaTriangleExclamation }
      : elapsed >= 2 * HOUR_MS
        ? { color: "text-yellow-400", Icon: FaClock }
        : { color: "text-gwgreen", Icon: null };

  return (
    <article
      aria-label={"Checkout of " + name}
      className="flex items-center border-2 border-gwblue w-full sm:w-110 min-h-46 bg-gwdarkblue"
    >
      <div className="flex-col p-3 w-40">
        <GameCover game={game} />
      </div>
      <div className="@container flex-col pr-3 py-3 w-full">
        <span className="font-bold">{name}</span>

        <dl className={detailsClass}>
          <dt className={labelClass}>Checked out</dt>
          <dd className={valueClass}>
            <time dateTime={checkOut.checkOut}>
              {formatDateTime(checkOut.checkOut)}
            </time>
          </dd>

          {checkOut.checkIn !== null ? (
            <>
              <dt className={labelClass}>Checked in</dt>
              <dd className={valueClass}>
                <time dateTime={checkOut.checkIn}>
                  {formatDateTime(checkOut.checkIn)}
                </time>
              </dd>
            </>
          ) : (
            <>
              <dt className={labelClass}>Out for</dt>
              <dd className={valueClass + " " + elapsedColor}>
                {ElapsedIcon && (
                  <ElapsedIcon
                    aria-hidden="true"
                    className="mr-1.5 inline-block size-4 align-[-0.125em]"
                  />
                )}
                {formatDuration(elapsed)}
              </dd>
            </>
          )}
        </dl>

        {playHref ? (
          // A link styled as the primary button. The game in its accessible
          // name tells apart the "Enter Play" buttons on a page of cards.
          <Link
            href={playHref}
            aria-label={"Enter Play for " + name}
            className={buttonVariants({ variant: "primary", size: "sm" }) + " mt-3"}
          >
            Enter Play
          </Link>
        ) : onEnterPlay ? (
          <Button
            variant="primary"
            size="sm"
            aria-label={"Enter Play for " + name}
            className="mt-3"
            onPress={onEnterPlay}
          >
            Enter Play
          </Button>
        ) : null}
      </div>
    </article>
  );
}

export default React.memo(CheckOutCard);
