// Push notifications in this browser. The service worker is public/sw.js.

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Only the dashboard, as the legacy apps share this origin and shouldn't run
// under this worker.
const SCOPE = `${BASE_PATH}/dashboard/`;

// How long signing out waits for the browser to unsubscribe.
const UNSUBSCRIBE_TIMEOUT_MS = 2000;

export type PushSupport =
  | "supported"
  /** An iPhone or iPad, where the site must be on the home screen first. */
  | "needs-install"
  | "unsupported";

export function pushSupport(): PushSupport {
  if (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  ) {
    return "supported";
  }
  // iPads say they are Macs, but no Mac has a touch screen.
  const isIos =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return isIos ? "needs-install" : "unsupported";
}

function toBase64Url(buffer: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function findSubscription() {
  const registration = await navigator.serviceWorker.getRegistration(SCOPE);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/**
 * This browser's subscription, if it has one made with the server's current
 * key. The server can't send to one made with another.
 */
export async function getPushSubscription(publicKey: string) {
  const subscription = await findSubscription();
  const key = subscription?.options.applicationServerKey;
  return key && toBase64Url(key) === publicKey ? subscription : null;
}

/** Subscribe this browser. Notifications must have been allowed already. */
export async function subscribeToPush(publicKey: string) {
  const existing = await getPushSubscription(publicKey);
  if (existing) return existing;

  // One made with another key would make subscribing fail.
  await (await findSubscription())?.unsubscribe();

  const registration = await navigator.serviceWorker.register(
    `${BASE_PATH}/sw.js`,
    { scope: SCOPE }
  );
  await whenActive(registration);
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  });
}

// Subscribing needs an active worker. navigator.serviceWorker.ready would never
// resolve on a page outside the scope.
function whenActive(registration: ServiceWorkerRegistration) {
  const worker = registration.installing ?? registration.waiting;
  if (registration.active || !worker) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") resolve();
      if (worker.state === "redundant") {
        reject(new Error("The service worker failed to start"));
      }
    });
  });
}

/**
 * End this browser's subscription when signing out, so whoever uses it next
 * doesn't see this user's notifications. The server drops it on its next try to
 * send there. Never rejects, and gives up if the browser is slow, so that it
 * can't keep anyone from signing out.
 */
export async function forgetPushSubscription() {
  if (pushSupport() !== "supported") return;
  await Promise.race([
    findSubscription()
      .then((subscription) => subscription?.unsubscribe())
      .catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, UNSUBSCRIBE_TIMEOUT_MS)),
  ]);
}
