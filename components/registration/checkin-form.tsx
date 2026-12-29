"use client";
import React, { useRef, useState } from "react";
import { Button, toast } from "@heroui/react";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import { SimpleTextField } from "@/components/ui/simple-field";
import { toastCheckinError, toastCheckinNetworkError } from "@/utilities/toastFetchError";

/**
 * Kiosk form where attendees check themselves in, one after another. The
 * signed-in user is the kiosk, not the attendee.
 */
export default function CheckinForm({ conventionId }: { conventionId: number }) {
  const session = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState("");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [isSubmitting, setSubmitting] = useState(false);

  const checkIn = (token?: string) =>
    frontendFetch(
      "POST",
      `/con/${conventionId}/checkIn`,
      { name: name.trim(), badgeNumber: badgeNumber.trim() },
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
        return;
      }

      toast("You're checked in!", {
        description: `Welcome, ${name.trim()}.`,
        variant: "success",
      });
      // Get ready for the next person.
      setName("");
      setBadgeNumber("");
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
      <SimpleTextField label="Badge Name" value={name} onChange={setName} isRequired />
      <SimpleTextField label="Badge Number" value={badgeNumber} onChange={setBadgeNumber} isRequired />

      <Button
        type="submit"
        isDisabled={isSubmitting || !session.data.token}
      >
        {isSubmitting ? "Checking in..." : "Check In"}
      </Button>
    </form>
  );
}
