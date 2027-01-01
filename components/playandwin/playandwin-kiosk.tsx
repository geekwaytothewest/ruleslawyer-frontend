"use client";
import React, { useEffect, useRef, useState } from "react";
import { Button } from "@heroui/react";
import CheckOutCard from "@/components/checkout/checkout-card";
import PlayEntryForm from "@/components/play/play-entry-form";
import { SimpleTextField } from "@/components/ui/simple-field";
import { useAuthRequest } from "@/utilities/swr/useAuthRequest";
import { useConvention } from "@/utilities/swr/useConvention";
import {
  toastBadgeLookupError,
  toastBadgeLookupNetworkError,
} from "@/utilities/toastFetchError";
import { KioskCheckOuts } from "@/types/models";

/**
 * The Play and Win kiosk at a convention, where attendees enter plays one after
 * another. Each enters their badge number, chooses one of their games, and
 * enters its play. The signed-in user is the kiosk, not the attendee.
 */
export default function PlayAndWinKiosk({ conventionId }: { conventionId: number }) {
  const { convention } = useConvention(conventionId);
  // The badge being entered for, and its games. Null while asking for a badge.
  const [found, setFound] = useState<KioskCheckOuts | null>(null);
  const [checkOutId, setCheckOutId] = useState<number | null>(null);

  const startOver = () => {
    setFound(null);
    setCheckOutId(null);
  };

  return (
    // The sidebar's margin is usually what keeps the page off the left edge.
    <main className="flex flex-col gap-8 pb-10 pl-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1>{convention?.name ? `${convention.name} Play and Win` : "Play and Win"}</h1>
        {found && (
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Badge: <b>{found.attendee.badgeName}</b> (#{found.attendee.badgeNumber})
            </span>
            <Button variant="secondary" onPress={startOver}>
              Start Over
            </Button>
          </div>
        )}
      </header>

      {!found ? (
        <BadgeForm conventionId={conventionId} onFound={setFound} />
      ) : checkOutId === null ? (
        <section aria-labelledby="games" className="flex flex-col gap-5">
          <h2 id="games">Checked In, Not Yet Submitted</h2>
          {found.checkOuts.length > 0 ? (
            <div className="flex flex-wrap gap-5">
              {found.checkOuts.map((c) => (
                <CheckOutCard
                  key={c.id}
                  checkOut={c}
                  onEnterPlay={() => setCheckOutId(c.id)}
                />
              ))}
            </div>
          ) : (
            <p role="status">
              You have no plays to enter. Play and Win games show up here once
              they&apos;re checked in at the library.
            </p>
          )}
        </section>
      ) : (
        <PlayEntryForm
          key={checkOutId}
          playId={checkOutId}
          kiosk={{
            conventionId,
            hasMore: found.checkOuts.some((c) => c.id !== checkOutId),
            onEntered: () =>
              setFound({
                ...found,
                checkOuts: found.checkOuts.filter((c) => c.id !== checkOutId),
              }),
            onBack: () => setCheckOutId(null),
            onDone: startOver,
          }}
        />
      )}
    </main>
  );
}

function BadgeForm({
  conventionId,
  onFound,
}: {
  conventionId: number;
  onFound: (found: KioskCheckOuts) => void;
}) {
  const { request, token } = useAuthRequest();
  const formRef = useRef<HTMLFormElement>(null);
  const [badge, setBadge] = useState("");
  const [isBusy, setBusy] = useState(false);

  // Ready for the next person to type.
  useEffect(() => {
    formRef.current?.querySelector("input")?.focus();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const badgeNumber = badge.trim();
    if (isBusy || !badgeNumber) return;
    setBusy(true);

    try {
      const res = await request(
        "GET",
        `/playAndWin/con/${conventionId}/checkOuts?badgeNumber=${encodeURIComponent(badgeNumber)}`
      );
      if (res.ok) {
        onFound(await res.json());
        return;
      }
      await toastBadgeLookupError(res);
      // Select what was entered, so typing again replaces it.
      const input = formRef.current?.querySelector("input");
      input?.focus();
      input?.select();
    } catch {
      toastBadgeLookupNetworkError();
    } finally {
      setBusy(false);
    }
  };

  return (
    // autoComplete is off so the browser doesn't suggest earlier attendees. The
    // field is read-only rather than disabled while busy, to keep focus.
    <form
      ref={formRef}
      onSubmit={onSubmit}
      autoComplete="off"
      className="flex w-full max-w-md flex-col gap-4"
    >
      <p>Enter your badge number to record a play.</p>
      <SimpleTextField
        label="Badge Number"
        value={badge}
        onChange={setBadge}
        isReadOnly={isBusy}
        inputMode="numeric"
      />
      <Button type="submit" isDisabled={isBusy || !token || !badge.trim()}>
        {isBusy ? "Finding your games..." : "Next"}
      </Button>
    </form>
  );
}
