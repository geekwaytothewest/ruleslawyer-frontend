"use client";
import React, { use } from "react";
import PlayEntryForm from "@/components/play/play-entry-form";

type Params = Promise<{ playId: string }>;

// Enter a Play & Win play for one of the user's own checkouts. playId is the
// checkout's id, linked from the checked-in cards on Your Plays.
export default function PlayView(props: { params: Params }) {
  const params = use(props.params);

  return (
    <div>
      <PlayEntryForm playId={Number(params.playId)} />
    </div>
  );
}
