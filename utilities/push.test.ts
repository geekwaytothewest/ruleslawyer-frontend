import {
  forgetPushSubscription,
  getPushSubscription,
  pushSupport,
  subscribeToPush,
} from "@/utilities/push";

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

// Bytes whose base64 has every character that base64url changes: "+//+AQ==".
const KEY_BYTES = new Uint8Array([251, 255, 254, 1]).buffer;
const KEY = "-__-AQ";
const OTHER_KEY_BYTES = new Uint8Array([1, 2, 3]).buffer;

const makeSubscription = (applicationServerKey: ArrayBuffer | null) => ({
  options: { applicationServerKey },
  unsubscribe: jest.fn().mockResolvedValue(true),
});

describe("getPushSubscription", () => {
  it("returns a subscription made with the current key", async () => {
    const subscription = makeSubscription(KEY_BYTES);
    setServiceWorker(async () => subscription);
    await expect(getPushSubscription(KEY)).resolves.toBe(subscription);
  });

  it.each([
    ["was made with another key", makeSubscription(OTHER_KEY_BYTES)],
    ["has no key", makeSubscription(null)],
    ["doesn't exist", null],
  ])("returns null when the subscription %s", async (_, subscription) => {
    setServiceWorker(async () => subscription);
    await expect(getPushSubscription(KEY)).resolves.toBeNull();
  });

  it("returns null when no service worker is registered", async () => {
    Object.defineProperty(navigator, "serviceWorker", {
      value: { getRegistration: async () => undefined },
      configurable: true,
    });
    await expect(getPushSubscription(KEY)).resolves.toBeNull();
  });
});

describe("subscribeToPush", () => {
  class FakeWorker extends EventTarget {
    state = "installing";
    become(state: string) {
      this.state = state;
      this.dispatchEvent(new Event("statechange"));
    }
  }

  const created = makeSubscription(KEY_BYTES);

  const setUp = (
    existing: ReturnType<typeof makeSubscription> | null,
    workers: {
      active?: FakeWorker;
      installing?: FakeWorker;
      waiting?: FakeWorker;
    } = { active: new FakeWorker() },
  ) => {
    const subscribe = jest.fn().mockResolvedValue(created);
    const register = jest
      .fn()
      .mockResolvedValue({ ...workers, pushManager: { subscribe } });
    const getRegistration = jest.fn().mockResolvedValue({
      pushManager: { getSubscription: async () => existing },
    });
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register, getRegistration },
      configurable: true,
    });
    return { subscribe, register, getRegistration };
  };

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("registers the worker for the dashboard only, and subscribes", async () => {
    const { subscribe, register, getRegistration } = setUp(null);

    await expect(subscribeToPush(KEY)).resolves.toBe(created);

    expect(getRegistration).toHaveBeenCalledWith("/dashboard/");
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/dashboard/" });
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: KEY,
    });
  });

  it("reuses a subscription made with the current key", async () => {
    const existing = makeSubscription(KEY_BYTES);
    const { subscribe, register } = setUp(existing);

    await expect(subscribeToPush(KEY)).resolves.toBe(existing);

    expect(existing.unsubscribe).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("ends a subscription made with another key before subscribing", async () => {
    const existing = makeSubscription(OTHER_KEY_BYTES);
    const { subscribe } = setUp(existing);

    await expect(subscribeToPush(KEY)).resolves.toBe(created);

    expect(existing.unsubscribe).toHaveBeenCalledTimes(1);
    expect(existing.unsubscribe.mock.invocationCallOrder[0]).toBeLessThan(
      subscribe.mock.invocationCallOrder[0],
    );
  });

  it.each(["installing", "waiting"] as const)(
    "waits for a worker that is %s to activate",
    async (slot) => {
      const worker = new FakeWorker();
      const { subscribe } = setUp(null, { [slot]: worker });
      const subscribed = subscribeToPush(KEY);

      await settle();
      worker.become("activating");
      await settle();
      expect(subscribe).not.toHaveBeenCalled();

      worker.become("activated");
      await expect(subscribed).resolves.toBe(created);
    },
  );

  it("fails without subscribing when the worker can't start", async () => {
    const worker = new FakeWorker();
    const { subscribe } = setUp(null, { installing: worker });
    const subscribed = subscribeToPush(KEY);

    await settle();
    worker.become("redundant");

    await expect(subscribed).rejects.toThrow(
      "The service worker failed to start",
    );
    expect(subscribe).not.toHaveBeenCalled();
  });
});
