"use client";
import React, { useRef, useState } from "react";
import { Button, toast } from "@heroui/react";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import { SimpleTextField } from "@/components/ui/simple-field";
import { toastCheckinError, toastCheckinNetworkError } from "@/utilities/toastFetchError";

/**
 * What to look the attendee up by. A handheld scanner types the badge's QR code
 * into the field, which is a URL ending in /qr/<code>; anything else is a badge
 * number.
 */
function parseBadge(input: string) {
  const qrCode = input.match(/\/qr\/([^/?#\s]+)/i)?.[1];
  return qrCode ? { qrCode } : { badgeNumber: input.trim() };
}

/**
 * Kiosk form where attendees check themselves in, one after another. The
 * signed-in user is the kiosk, not the attendee.
 */
export default function CheckinForm({ conventionId }: { conventionId: number }) {
  const session = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [badge, setBadge] = useState("");
  const [isSubmitting, setSubmitting] = useState(false);

  const checkIn = (token?: string) =>
    frontendFetch(
      "POST",
      `/con/${conventionId}/checkIn`,
      parseBadge(badge),
      token
    );

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      let res = await checkIn(session.data.token);
      // The page stays open for days, so its access token can expire.
      if (res.status === 401) {
        res = await checkIn(await session.refreshToken());
      }

      if (!res.ok) {
        await toastCheckinError(res);
        // Select what was entered, so the next scan replaces it.
        const input = formRef.current?.querySelector("input");
        input?.focus();
        input?.select();
        return;
      }

      const { badgeName }: { badgeName: string } = await res.json();
      toast("You're checked in!", {
        description: `Welcome, ${badgeName}.`,
        variant: "success",
      });
      // Get ready for the next person.
      setBadge("");
      formRef.current?.querySelector("input")?.focus();
    } catch {
      toastCheckinNetworkError();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // autoComplete is off so the browser doesn't suggest earlier attendees.
    <form
      ref={formRef}
      onSubmit={onSubmit}
      autoComplete="off"
      className="flex w-full max-w-md flex-col gap-4"
    >
      <SimpleTextField label="Badge Number or QR Code" value={badge} onChange={setBadge} isRequired />

      <Button
        type="submit"
        isDisabled={isSubmitting || !session.data.token}
      >
        {isSubmitting ? "Checking in..." : "Check In"}
      </Button>
    </form>
  );
}
