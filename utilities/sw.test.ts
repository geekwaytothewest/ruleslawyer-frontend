// Tests of the service worker, public/sw.js. They aren't next to it because
// everything in public/ is served.

type Handler = (event: unknown) => void;

const SCOPE = "http://localhost/app/dashboard/";

const handlers: Record<string, Handler> = {};
const showNotification = jest.fn();
const skipWaiting = jest.fn();
const clients = {
  claim: jest.fn(),
  matchAll: jest.fn(),
  openWindow: jest.fn(),
};

/** Send the worker an event, and wait for what it passes to waitUntil. */
async function dispatch(type: string, event: object = {}) {
  const waitUntil = jest.fn();
  handlers[type]({ ...event, waitUntil });
  await Promise.all(waitUntil.mock.calls.map(([promise]) => promise));
  return waitUntil;
}

beforeAll(() => {
  // In jsdom `self` is the window, so give it what a worker's has.
  window.history.replaceState(null, "", "/app/sw.js");
  Object.assign(self, {
    skipWaiting,
    clients,
    registration: { scope: SCOPE, showNotification },
  });
  const listen = jest
    .spyOn(self, "addEventListener")
    .mockImplementation((type: string, handler: unknown) => {
      handlers[type] = handler as Handler;
    });
  jest.requireActual("../public/sw.js");
  listen.mockRestore();
});

beforeEach(() => {
  jest.resetAllMocks();
});

describe("starting", () => {
  it("takes over right away", async () => {
    clients.claim.mockResolvedValue(undefined);

    await dispatch("install");
    expect(skipWaiting).toHaveBeenCalled();

    const waitUntil = await dispatch("activate");
    expect(clients.claim).toHaveBeenCalled();
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });

  it("has no fetch handler, so it can't affect how pages load", () => {
    expect(Object.keys(handlers).sort()).toEqual([
      "activate",
      "install",
      "notificationclick",
      "push",
    ]);
  });
});

describe("push", () => {
  it("shows the message", async () => {
    const message = {
      title: "You won!",
      body: "Come and get it",
      tag: "prize-1",
      path: "prizes",
    };
    const waitUntil = await dispatch("push", {
      data: { json: () => message },
    });

    expect(showNotification).toHaveBeenCalledWith("You won!", {
      body: "Come and get it",
      tag: "prize-1",
      icon: "http://localhost/app/gw-square.png",
      data: { path: "prizes" },
    });
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });

  // Browsers revoke a site's subscription if it doesn't show its messages.
  it.each([
    ["no data", null],
    ["a null message", { json: () => null }],
    ["an empty message", { json: () => ({}) }],
    [
      "a malformed message",
      {
        json: () => {
          throw new SyntaxError("bad JSON");
        },
      },
    ],
  ])("still shows a notification for %s", async (_, data) => {
    await dispatch("push", { data });

    expect(showNotification).toHaveBeenCalledTimes(1);
    expect(showNotification).toHaveBeenCalledWith(
      "Geekway to the West",
      expect.objectContaining({ data: { path: "" } }),
    );
  });
});

describe("notificationclick", () => {
  const makePage = (url: string) => ({
    url,
    focus: jest.fn().mockResolvedValue(undefined),
    navigate: jest.fn().mockResolvedValue(undefined),
  });

  const click = async (data?: { path: string }) => {
    const close = jest.fn();
    await dispatch("notificationclick", { notification: { close, data } });
    expect(close).toHaveBeenCalled();
  };

  it("opens the page when it isn't open", async () => {
    const other = makePage(`${SCOPE}games`);
    clients.matchAll.mockResolvedValue([other]);

    await click({ path: "prizes" });

    expect(clients.openWindow).toHaveBeenCalledWith(`${SCOPE}prizes`);
    expect(other.focus).not.toHaveBeenCalled();
    expect(other.navigate).not.toHaveBeenCalled();
  });

  it("opens the dashboard when the notification has no page", async () => {
    clients.matchAll.mockResolvedValue([]);
    await click();
    expect(clients.openWindow).toHaveBeenCalledWith(SCOPE);
  });

  it("focuses and reloads the page when it is already open", async () => {
    const open = makePage(`${SCOPE}prizes`);
    clients.matchAll.mockResolvedValue([makePage(SCOPE), open]);

    await click({ path: "prizes" });

    // Pages loaded before the worker took over count too.
    expect(clients.matchAll).toHaveBeenCalledWith({
      type: "window",
      includeUncontrolled: true,
    });
    expect(open.focus).toHaveBeenCalled();
    expect(open.navigate).toHaveBeenCalledWith(`${SCOPE}prizes`);
    expect(clients.openWindow).not.toHaveBeenCalled();
  });

  it("copes with an open page that refuses to reload", async () => {
    const open = makePage(`${SCOPE}prizes`);
    open.navigate.mockRejectedValue(new TypeError("not controlled"));
    clients.matchAll.mockResolvedValue([open]);

    await click({ path: "prizes" });

    expect(open.focus).toHaveBeenCalled();
    expect(clients.openWindow).not.toHaveBeenCalled();
  });
});
