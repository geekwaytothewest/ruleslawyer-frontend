"use client";
import React from "react";
import GameCover from "../game/game-cover";
import { DRAW_TYPE_NAMES } from "@/utilities/constants";
import { formatDateTime } from "@/utilities/formatTime";
import { Prize } from "@/types/models";

// A copy one of the signed-in user's badges won.
function PrizeCard({ prize }: { prize: Prize }) {
  const { draw, copy, attendee } = prize;
  const name = copy.game.name || "[unknown game]";

  return (
    <article
      aria-label={"Prize: " + name}
      className="flex items-center border-2 border-gwblue w-full sm:w-100 min-h-46 bg-gwdarkblue"
    >
      <div className="flex-col p-3 w-40">
        <GameCover game={copy.game} />
      </div>
      <div className="flex-col pr-3 py-3 w-full">
        <span className="font-bold">{name}</span>
        <div className="text-sm text-gwlightblue">
          <time dateTime={draw.certifiedAt}>
            {formatDateTime(draw.certifiedAt)}
          </time>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 mt-2 text-sm">
          <dt>Drawing</dt>
          <dd>{DRAW_TYPE_NAMES[draw.type]}</dd>
          <dt>Collection</dt>
          <dd>{copy.collection.name}</dd>
          {/* As printed on the label that staff put on the game. */}
          <dt>Copy</dt>
          <dd>{copy.barcodeLabel}</dd>
          <dt>Badge</dt>
          <dd>#{attendee.badgeNumber}</dd>
        </dl>
      </div>
    </article>
  );
}

export default React.memo(PrizeCard);
