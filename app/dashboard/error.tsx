"use client";

import React, { useEffect } from "react";

export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Surface the real error in the server/browser logs instead of failing
    // silently with Next's generic "Application error" page.
    console.error(error);
  }, [error]);

  // retry, not reset: reset only re-renders what the server already sent, so a
  // page that failed on the server would fail again without being re-fetched.
  return (
    <div className="pt-5">
      <h1 className="text-gwgreen text-2xl mb-2">Something went wrong</h1>
      <p className="mb-4">
        This page failed to load. Please try again, and if it keeps happening
        let an admin know.
      </p>
      {error.digest ? (
        <p className="text-gwblue mb-4">Reference: {error.digest}</p>
      ) : null}
      <button
        type="button"
        onClick={() => retry()}
        className="hover:text-gwgreen hover:cursor-pointer underline"
      >
        Try again
      </button>
    </div>
  );
}
