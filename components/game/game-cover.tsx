"use client";
import React, { useCallback, useMemo, useState } from "react";
import { IoLibrary } from "react-icons/io5";
import { Game } from "@/types/models";

interface GameCoverProps {
  // null/undefined (e.g. a checkout with no copy linked) shows the placeholder.
  game?: Pick<Game, "id" | "name" | "lastBGGSync"> | null;
}

// A game's cover-art thumbnail, shared by the game, checkout and play cards.
function GameCover({ game }: GameCoverProps) {
  // Cover art is no longer inlined in the game JSON; it's streamed from a
  // dedicated public backend route. Point the <img> straight at it and fall
  // back to the placeholder icon if the game has no cover (the route 404s,
  // firing onError).
  //
  // Remember WHICH source failed rather than a plain flag: when the source
  // changes — a different game, or the same game getting new art after a BGG
  // resync — the image is retried automatically. (A flag keyed only on the
  // game id left the placeholder stuck for a game that previously had no
  // cover.)
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // The cover route sends a long-lived Cache-Control header, so the browser
  // keeps serving the old image after a BGG resync swaps in new art. Bust the
  // cache by keying a query param on lastBGGSync, which changes on every sync.
  const coverArtSrc = useMemo(() => {
    const id = game?.id;
    if (id == null) return null;
    const base = `${process.env.NEXT_PUBLIC_API_URL}/game/${id}/cover`;
    return game?.lastBGGSync
      ? `${base}?v=${encodeURIComponent(game.lastBGGSync)}`
      : base;
  }, [game?.id, game?.lastBGGSync]);

  // On a server-rendered page the <img> is in the HTML, so the browser can
  // finish loading it (a 404 for a game with no cover) before React hydrates
  // and attaches onError. That error is never delivered, which left a broken
  // image instead of the placeholder, often on a refresh. So when the <img>
  // mounts, catch a load that has already failed: complete, but no pixels.
  const catchEarlyFailure = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && img.complete && img.naturalWidth === 0 && coverArtSrc) {
        setFailedSrc(coverArtSrc);
      }
    },
    [coverArtSrc]
  );

  if (!coverArtSrc || failedSrc === coverArtSrc) {
    return <IoLibrary size={64} />;
  }

  return (
    <img
      ref={catchEarlyFailure}
      src={coverArtSrc}
      alt={game?.name ?? ""}
      onError={() => setFailedSrc(coverArtSrc)}
      className="w-full max-h-40 object-contain"
    />
  );
}

export default React.memo(GameCover);
