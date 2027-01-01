"use client";
import React from "react";
import Link from "next/link";
import { buttonVariants } from "@heroui/react";
import { FaHandHolding, FaRegSquare, FaSquareCheck } from "react-icons/fa6";
import GameCover from "../game/game-cover";
import { formatDateTime } from "@/utilities/formatTime";
import { PlayWithCheckOut } from "@/types/models";

interface PlayCardProps {
  play: PlayWithCheckOut;
  /** When set, the card shows an "Edit Play" button linking here. */
  editHref?: string;
}

function PlayerRating({ rating }: { rating: number | null }) {
  if (!rating) return <span className="text-gwlightblue">No rating</span>;

  return (
    <span className="text-yellow-400">
      <span aria-hidden="true">{rating}★</span>
      <span className="sr-only">Rated {rating} out of 5</span>
    </span>
  );
}

// Looks like a checkbox, but only shows the answer: it's changed by editing
// the play.
function WantToWin({ wantToWin }: { wantToWin: boolean }) {
  const label = wantToWin ? "Entered to win" : "Not entered to win";
  const Icon = wantToWin ? FaSquareCheck : FaRegSquare;

  return (
    <span title={label} className="flex items-center gap-1">
      <Icon
        aria-hidden="true"
        className={wantToWin ? "text-gwgreen" : "text-gwlightblue"}
      />
      <span aria-hidden="true">Want</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

// Marks who checked the game out, for people who can't tell by color.
function BorrowerIcon() {
  return (
    <FaHandHolding
      aria-hidden="true"
      className="mr-1 inline-block size-4 align-[-0.125em] text-gwlightorange"
    />
  );
}

function PlayCard({ play, editHref }: PlayCardProps) {
  const game = play.checkOut.copy?.game ?? null;
  const name = game?.name || "[unknown game]";
  const borrower = play.checkOut.attendee;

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

          {/* Whoever checked the game out isn't always one of the players. The
              name's color and icon match their bubble below when they are. */}
          {borrower ? (
            <div className="text-sm">
              <span className="text-gwlightblue">Checked out by:</span>{" "}
              <span className="text-gwlightorange">
                <BorrowerIcon />
                {borrower.badgeName || "[unknown attendee]"}
                {borrower.id === play.attendeeId ? " (you)" : ""}
              </span>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 pb-3 pr-3 @max-sm:col-span-2 @max-sm:pl-3 @sm:self-start @sm:pt-2">
          <ul aria-label="Players" className="flex flex-wrap gap-2">
            {play.checkOut.players.map((p) => (
              <li
                key={p.id}
                className={
                  "flex max-w-full flex-wrap items-center gap-x-2 rounded-2xl border-2 px-3 py-1 text-sm " +
                  (p.attendeeId === borrower?.id
                    ? "border-gwlightorange"
                    : "border-gwgreen")
                }
              >
                <span className="min-w-0 wrap-break-word">
                  {p.attendeeId === borrower?.id ? <BorrowerIcon /> : null}
                  {p.attendee.badgeName || "[unknown player]"}
                  {/* The viewer's own seat at the table. */}
                  {p.attendeeId === play.attendeeId ? " (you)" : ""}
                </span>
                <PlayerRating rating={p.rating} />
                <WantToWin wantToWin={p.wantToWin} />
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
