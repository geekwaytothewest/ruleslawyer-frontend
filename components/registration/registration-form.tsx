"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@heroui/react";
import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import { SimpleTextField } from "@/components/ui/simple-field";
import { toastNetworkError, toastRegistrationError } from "@/utilities/toastFetchError";

export default function RegistrationForm({ qrCode }: { qrCode: string }) {
  const session = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [isSubmitting, setSubmitting] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    frontendFetch(
      "POST",
      "/qr",
      { qrCode: qrCode.trim(), name: name.trim(), badgeNumber: badgeNumber.trim() },
      session?.data?.token
    )
      .then((res) => {
        if (!res.ok) {
          setSubmitting(false);
          return toastRegistrationError(res);
        }
        // Leave the button disabled while navigating so it can't double-submit.
        router.push("/dashboard/plays");
      })
      .catch(() => {
        toastNetworkError();
        setSubmitting(false);
      });
  };

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-4">
      <SimpleTextField label="QR Code" value={qrCode} isReadOnly isRequired />
      <SimpleTextField label="Badge Name" value={name} onChange={setName} isRequired />
      <SimpleTextField label="Badge Number" value={badgeNumber} onChange={setBadgeNumber} isRequired />
      <p className="text-sm">
        You must be 13 or older to have an app account. See our{" "}
        <Link href="/privacy" className="underline hover:text-gwgreen">Privacy Policy</Link>.
      </p>
      <Button
        type="submit"
        isDisabled={isSubmitting || !session?.data?.token}
      >
        {isSubmitting ? "Submitting..." : "Submit"}
      </Button>
    </form>
  );
}
