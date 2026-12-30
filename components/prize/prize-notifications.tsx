"use client";

import { useEffect, useState } from "react";
import { Button } from "@heroui/react";
import frontendFetch from "@/utilities/frontendFetch";
import {
  getPushSubscription,
  pushSupport,
  subscribeToPush,
} from "@/utilities/push";
import { useAuth } from "@/utilities/swr/useAuth";
import { toastNotificationsError } from "@/utilities/toastFetchError";

type Status =
  | "loading"
  | "unavailable"
  | "needs-install"
  | "blocked"
  | "off"
  | "on";

const save = (subscription: PushSubscription, token: string) =>
  frontendFetch("POST", "/push/subscription", subscription.toJSON(), token);

/** Turns push notifications about won prizes on or off in this browser. */
export default function PrizeNotifications() {
  const [status, setStatus] = useState<Status>("loading");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [isSaving, setSaving] = useState(false);
  const token = useAuth()?.data?.token;

  useEffect(() => {
    if (!token) return;
    let ignore = false;

    const load = async (): Promise<Status> => {
      const support = pushSupport();
      if (support === "unsupported") return "unavailable";

      const res = await frontendFetch("GET", "/push/key", null, token);
      const key = res.ok ? (await res.json()).publicKey : null;
      // Not set up on the server.
      if (!key) return "unavailable";
      if (support === "needs-install") return "needs-install";
      if (ignore) return "loading";
      setPublicKey(key);

      if (Notification.permission === "denied") return "blocked";
      const subscription = await getPushSubscription(key);
      if (!subscription) return "off";
      // Save it again, in case the server dropped it or someone else used this
      // browser before.
      return (await save(subscription, token)).ok ? "on" : "off";
    };

    load()
      .catch((): Status => "unavailable")
      .then((loaded) => {
        if (!ignore) setStatus(loaded);
      });
    return () => {
      ignore = true;
    };
  }, [token]);

  const turnOn = async () => {
    if (!token || !publicKey) return;
    setSaving(true);
    try {
      // First, as browsers only let a click ask for permission.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "blocked" : "off");
        return;
      }
      const subscription = await subscribeToPush(publicKey);
      const res = await save(subscription, token);
      if (res.ok) {
        setStatus("on");
      } else {
        await subscription.unsubscribe();
        toastNotificationsError("Unable to turn on notifications", res);
      }
    } catch {
      toastNotificationsError("Unable to turn on notifications");
    } finally {
      setSaving(false);
    }
  };

  const turnOff = async () => {
    if (!token || !publicKey) return;
    setSaving(true);
    try {
      const subscription = await getPushSubscription(publicKey);
      if (subscription) {
        // This alone stops them; telling the server just tidies up.
        await subscription.unsubscribe();
        await frontendFetch(
          "DELETE",
          "/push/subscription",
          { endpoint: subscription.endpoint },
          token
        ).catch(() => {});
      }
      setStatus("off");
    } catch {
      toastNotificationsError("Unable to turn off notifications");
    } finally {
      setSaving(false);
    }
  };

  if (status === "loading" || status === "unavailable") return null;

  return (
    <section
      aria-label="Prize notifications"
      className="flex flex-wrap items-center gap-3"
    >
      {status === "off" ? (
        <>
          <Button variant="primary" isDisabled={isSaving} onPress={turnOn}>
            Notify Me When I Win
          </Button>
          <p className="text-sm">
            Get a notification on this device when you win a prize.
          </p>
        </>
      ) : null}
      {status === "on" ? (
        <>
          <p>This device will be notified when you win a prize.</p>
          <Button variant="secondary" isDisabled={isSaving} onPress={turnOff}>
            Turn Off
          </Button>
        </>
      ) : null}
      {status === "blocked" ? (
        <p>
          Notifications are blocked for this site. To hear when you win a prize,
          allow them in your browser&apos;s settings, then reload this page.
        </p>
      ) : null}
      {status === "needs-install" ? (
        <p>
          To be notified when you win a prize on an iPhone or iPad, access the
          library from Safari, then tap Share, then Add to Home Screen.
          Open Geekway from your home screen, sign in, and come back to this page.
        </p>
      ) : null}
    </section>
  );
}
