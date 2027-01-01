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
        <ScanSoundButton />
      </div>

      <div className="grid gap-10 lg:grid-cols-2 xl:grid-cols-3">
        <CheckInOutForm
          conventionId={conventionId}
          formRef={formRef}
          onChanged={refreshLists}
        />
        <CopySearch
          conventionId={conventionId}
          onSearched={() => formRef.current?.querySelector("input")?.focus()}
        />
        <div className="flex flex-col gap-6">
          <CheckOutsLegend />
          <CheckOutsList
            title="Recent Checkouts"
            checkOuts={recent.checkOuts}
            hasError={!!recent.error}
          />
          <CheckOutsList
            title="Longest Checkouts"
            checkOuts={longest.checkOuts}
            hasError={!!longest.error}
          />
        </div>
      </div>
    </div>
  );
}
