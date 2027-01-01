"use client";
import React, { useState } from "react";
import { Button } from "@heroui/react";
import clsx from "clsx";
import GameCover from "@/components/game/game-cover";
import { SimpleTextField } from "@/components/ui/simple-field";
import { formatDateTime } from "@/utilities/formatTime";
import { useLibrarianRequest } from "@/utilities/swr/useLibrarian";
import { toastLibrarianError, toastLibrarianNetworkError } from "@/utilities/toastFetchError";
import { LibrarianCopy } from "@/types/models";

const ERROR_TITLE = "Unable to search";

interface CopySearchProps {
  conventionId: number;
  /** Called after a search, to get ready for the next scan. */
  onSearched: () => void;
}

/** Finds copies at the convention, and who has the ones that are out. */
export default function CopySearch({ conventionId, onSearched }: CopySearchProps) {
  const { request, token } = useLibrarianRequest(conventionId);
  const [search, setSearch] = useState("");
  const [copies, setCopies] = useState<LibrarianCopy[] | null>(null);
  const [isSearching, setSearching] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = search.trim();
    if (!text || isSearching) return;
    setSearching(true);
    setCopies(null);

    try {
      const res = await request("GET", `/copies?search=${encodeURIComponent(text)}`);
      if (!res.ok) {
        await toastLibrarianError(ERROR_TITLE, res);
        return;
      }
      setCopies(await res.json());
      setSearch("");
      onSearched();
    } catch {
      toastLibrarianNetworkError(ERROR_TITLE);
    } finally {
      setSearching(false);
    }
  };

  return (
    <section aria-labelledby="copy-search">
      <h2 id="copy-search" className="mb-2">Search Copies</h2>

      <form onSubmit={onSubmit} autoComplete="off">
        <SimpleTextField
          label="Copy ID or Title"
          value={search}
          onChange={setSearch}
          isReadOnly={isSearching}
        />
        <Button type="submit" isDisabled={!search.trim() || isSearching || !token}>
          {isSearching ? "Searching..." : "Search"}
        </Button>
      </form>

      <div role="status" className="mt-4 mb-2">
        {copies &&
          (copies.length === 0
            ? "No copies match that search."
            : `Found ${copies.length} ${copies.length === 1 ? "copy" : "copies"}`)}
      </div>

      {copies && copies.length > 0 && (
        <ul className="flex max-h-[32rem] flex-col gap-2 overflow-auto">
          {copies.map((copy) => {
            const checkOut = copy.checkOuts[0];
            return (
              <li
                key={copy.id}
                className={clsx(
                  "flex items-center gap-3 border-l-4 bg-gwdarkblue px-3 py-2",
                  checkOut ? "border-gwlightred" : "border-gwgreen"
                )}
              >
                <div className="w-16 shrink-0">
                  <GameCover game={copy.game} />
                </div>
                <div className="min-w-0">
                  <p className="font-bold">{copy.game.name} ({copy.barcodeLabel})</p>
                  <p className="text-sm text-gwlightblue">{copy.collection.name}</p>
                  <p>
                    {checkOut
                      ? `Borrowed ${formatDateTime(checkOut.checkOut)} by ${checkOut.attendee.badgeName}`
                      : "Available"}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
