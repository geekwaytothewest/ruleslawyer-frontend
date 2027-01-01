"use client";
import React, { useRef } from "react";
import { useConvention } from "@/utilities/swr/useConvention";
import { useLibrarianCheckOuts } from "@/utilities/swr/useLibrarian";
import CheckInOutForm from "./check-in-out-form";
import CheckOutsList, { CheckOutsLegend } from "./checkouts-list";
import CopySearch from "./copy-search";
import ScanSoundButton from "./scan-sound-button";

// Other desks check games in and out too, which shows up first in the recent
// checkouts.
const RECENT_REFRESH_MS = 3_000;
const LONGEST_REFRESH_MS = 30_000;

/** The library desk at a convention: finding, lending and returning games. */
export default function LibrarianDesk({ conventionId }: { conventionId: number }) {
  const { convention } = useConvention(conventionId);
  const recent = useLibrarianCheckOuts(conventionId, "recent", RECENT_REFRESH_MS);
  const longest = useLibrarianCheckOuts(conventionId, "longest", LONGEST_REFRESH_MS);
  const formRef = useRef<HTMLFormElement>(null);

  // The backend decides who may work the desk, and says so on the first load.
  if (recent.isForbidden) {
    return <p>You need to be a librarian for this convention to use this page.</p>;
  }
  if (!recent.checkOuts && !recent.error) return <p>Loading...</p>;

  const refreshLists = () => {
    void recent.mutate();
    void longest.mutate();
  };

  return (
    <div className="pb-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1>{convention?.name ? `${convention.name} Library` : "Library"}</h1>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <CheckOutsLegend />
          <ScanSoundButton />
        </div>
      </div>

      {/* Each column stacks on its own, so a long search doesn't push down the
          recent checkouts. With three columns, the second group is two of them.
          With one, neither group is a box (contents) and the order puts search
          ahead of the lists. */}
      <div className="grid gap-10 lg:grid-cols-2 xl:grid-cols-3">
        <div className="contents lg:flex lg:flex-col lg:gap-10">
          <div className="max-lg:order-1">
            <CheckInOutForm
              conventionId={conventionId}
              formRef={formRef}
              onChanged={refreshLists}
            />
          </div>
          <div className="max-lg:order-3">
            <CheckOutsList
              title="Recent Checkouts"
              checkOuts={recent.checkOuts}
              hasError={!!recent.error}
            />
          </div>
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-10 xl:contents">
          <div className="max-lg:order-2">
            <CopySearch
              conventionId={conventionId}
              onSearched={() => formRef.current?.querySelector("input")?.focus()}
            />
          </div>
          <div className="max-lg:order-4">
            <CheckOutsList
              title="Longest Checkouts"
              checkOuts={longest.checkOuts}
              hasError={!!longest.error}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
