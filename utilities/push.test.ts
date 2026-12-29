import { forgetPushSubscription, pushSupport } from "@/utilities/push";

const setUserAgent = (userAgent: string, maxTouchPoints = 0) => {
  Object.defineProperty(navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
  Object.defineProperty(navigator, "maxTouchPoints", {
    value: maxTouchPoints,
    configurable: true,
  });
};

const setServiceWorker = (getSubscription: () => Promise<unknown>) => {
  Object.defineProperty(navigator, "serviceWorker", {
    value: {
      getRegistration: async () => ({ pushManager: { getSubscription } }),
    },
    configurable: true,
  });
  Object.assign(window, { PushManager: {}, Notification: {} });
};

afterEach(() => {
  Reflect.deleteProperty(navigator, "serviceWorker");
  Reflect.deleteProperty(window, "PushManager");
  Reflect.deleteProperty(window, "Notification");
});

describe("pushSupport", () => {
  it.each([
    ["an iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5, "needs-install"],
    ["an iPad", "Mozilla/5.0 (Macintosh; Intel Mac OS X)", 5, "needs-install"],
    ["an old Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X)", 0, "unsupported"],
  ])("without push on %s", (_, userAgent, touchPoints, expected) => {
    setUserAgent(userAgent, touchPoints);
    expect(pushSupport()).toBe(expected);
  });

  it("is supported on an iPhone's home screen", () => {
    setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5);
    setServiceWorker(async () => null);
    expect(pushSupport()).toBe("supported");
  });
});

describe("forgetPushSubscription", () => {
  it("unsubscribes", async () => {
    const unsubscribe = jest.fn();
    setServiceWorker(async () => ({ unsubscribe }));
    await forgetPushSubscription();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it("doesn't hold up signing out when the browser fails or hangs", async () => {
    setServiceWorker(() => Promise.reject(new Error("no")));
    await expect(forgetPushSubscription()).resolves.toBeUndefined();

    jest.useFakeTimers();
    setServiceWorker(() => new Promise(() => {}));
    const forgotten = forgetPushSubscription();
    await jest.advanceTimersByTimeAsync(2000);
    await expect(forgotten).resolves.toBeUndefined();
    jest.useRealTimers();
  });
});
