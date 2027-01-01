"use client";
import React, { useEffect, useRef, useState } from "react";
import { Button, toast } from "@heroui/react";
import GameCover from "@/components/game/game-cover";
import { SimpleCheckbox } from "@/components/ui/simple-checkbox";
import { SimpleTextField } from "@/components/ui/simple-field";
import { playScanSound } from "@/utilities/scanSound";
import { useLibrarianRequest } from "@/utilities/swr/useLibrarian";
import { toastLibrarianError, toastLibrarianNetworkError } from "@/utilities/toastFetchError";
import { LibrarianCheckOut, LibrarianCopy } from "@/types/models";

interface CheckInOutFormProps {
  conventionId: number;
  formRef: React.RefObject<HTMLFormElement | null>;
  /** Called after a game goes out or comes back. */
  onChanged: () => void;
}

/**
 * Checks games in and out with a handheld scanner, which types the code it
 * reads and presses Enter. Scanning a copy that is out checks it in. Scanning
 * one that is in asks for the badge to check it out to.
 */
export default function CheckInOutForm({ conventionId, formRef, onChanged }: CheckInOutFormProps) {
  const { request, token } = useLibrarianRequest(conventionId);
  const [code, setCode] = useState("");
  // The copy being checked out, once it has been scanned.
  const [copy, setCopy] = useState<LibrarianCopy | null>(null);
  const [badge, setBadge] = useState("");
  const [overrideLimit, setOverrideLimit] = useState(false);
  const [isBusy, setBusy] = useState(false);
  // State is too slow to stop a second Enter right after the first.
  const busyRef = useRef(false);

  // The first input is the one to scan into next.
  const copyId = copy?.id;
  useEffect(() => {
    formRef.current?.querySelector("input")?.focus();
  }, [copyId, formRef]);

  const reset = () => {
    setCode("");
    setCopy(null);
    setBadge("");
    setOverrideLimit(false);
  };

  const fail = async (title: string, res: Response) => {
    playScanSound("error");
    await toastLibrarianError(title, res);
  };

  const copyPath = `/copy/${encodeURIComponent(code)}`;

  const scanCopy = async () => {
    const res = await request("GET", copyPath);
    if (!res.ok) {
      setCode("");
      await fail("Unable to find copy", res);
      return;
    }

    const scanned: LibrarianCopy = await res.json();
    if (scanned.checkOuts.length === 0) {
      playScanSound("copy-found");
      setCopy(scanned);
      return;
    }

    const checkInRes = await request("POST", `${copyPath}/checkIn`);
    setCode("");
    if (!checkInRes.ok) {
      await fail("Unable to check in", checkInRes);
      return;
    }
    playScanSound("checked-in");
    // The collection says which shelf it goes back to.
    toast(`${scanned.game.name} was checked in`, {
      description: `Collection: ${scanned.collection.name}`,
      variant: "success",
    });
    onChanged();
  };

  const checkOut = async () => {
    const res = await request("POST", `${copyPath}/checkOut`, { badge, overrideLimit });
    if (!res.ok) {
      setBadge("");
      await fail("Unable to check out", res);
      return;
    }

    const { attendee, copy: checkedOut }: LibrarianCheckOut = await res.json();
    playScanSound("checked-out");
    toast(`${checkedOut?.game.name} was checked out`, {
      description: `To ${attendee.badgeName} (${attendee.badgeNumber})`,
      variant: "success",
    });
    reset();
    onChanged();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current || !(copy ? badge : code)) return;
    busyRef.current = true;
    setBusy(true);

    try {
      await (copy ? checkOut() : scanCopy());
    } catch {
      playScanSound("error");
      toastLibrarianNetworkError(copy ? "Unable to check out" : "Unable to check in or out");
    } finally {
      busyRef.current = false;
      setBusy(false);
      // Back from the button, if it was clicked.
      formRef.current?.querySelector("input")?.focus();
    }
  };

  return (
    <section aria-labelledby="check-in-out">
      <h2 id="check-in-out" className="mb-2">Check In / Out</h2>

      {/* autoComplete is off so the browser doesn't suggest earlier scans. The
          fields are read-only rather than disabled while busy, to keep focus. */}
      <form ref={formRef} onSubmit={onSubmit} autoComplete="off">
        {copy ? (
          <>
            <div className="mb-4 flex items-center gap-4">
              <div className="w-32 shrink-0">
                <GameCover game={copy.game} />
              </div>
              <p className="min-w-0">
                <span className="text-gwlightblue">Game: </span>
                <b>{copy.game.name} ({copy.barcodeLabel})</b>
                <span className="block text-sm text-gwlightblue">{copy.collection.name}</span>
              </p>
            </div>
            <SimpleTextField
              key="badge"
              label="Attendee Badge #"
              value={badge}
              onChange={(value) => setBadge(value.trim())}
              isReadOnly={isBusy}
            />
            <div className="mb-4">
              <SimpleCheckbox
                id="override-limit"
                label="Override Limit"
                isSelected={overrideLimit}
                onChange={setOverrideLimit}
                isDisabled={isBusy}
              />
            </div>
          </>
        ) : (
          <SimpleTextField
            key="copy"
            label="Copy ID"
            value={code}
            onChange={(value) => setCode(value.trim())}
            isReadOnly={isBusy}
          />
        )}

        <div className="flex gap-2">
          <Button type="submit" isDisabled={isBusy || !token || !(copy ? badge : code)}>
            {isBusy ? "Working..." : copy ? "Check Out" : "Submit"}
          </Button>
          {copy && (
            <Button variant="secondary" isDisabled={isBusy} onPress={reset}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
