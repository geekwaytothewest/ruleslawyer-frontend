import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PrizeNotifications from "@/components/prize/prize-notifications";
import frontendFetch from "@/utilities/frontendFetch";
import {
  getPushSubscription,
  pushSupport,
  subscribeToPush,
} from "@/utilities/push";
import { toastNotificationsError } from "@/utilities/toastFetchError";

jest.mock("@/utilities/frontendFetch", () => jest.fn());
jest.mock("@/utilities/push", () => ({
  pushSupport: jest.fn(),
  getPushSubscription: jest.fn(),
  subscribeToPush: jest.fn(),
}));
jest.mock("@/utilities/toastFetchError", () => ({
  toastNotificationsError: jest.fn(),
}));
jest.mock("@/utilities/swr/useAuth", () => ({
  useAuth: () => ({ data: { token: "token" } }),
}));

const fetchMock = frontendFetch as jest.Mock;
const support = pushSupport as jest.Mock;
const getSubscription = getPushSubscription as jest.Mock;
const subscribe = subscribeToPush as jest.Mock;

const json = { endpoint: "https://push.dev/1", keys: { p256dh: "p", auth: "a" } };
const subscription = {
  endpoint: json.endpoint,
  toJSON: () => json,
  unsubscribe: jest.fn(),
};
const requestPermission = jest.fn();

function setUp({
  permission = "default",
  publicKey = "key" as string | null,
  saved = true,
} = {}) {
  Object.assign(window, { Notification: { permission, requestPermission } });
  fetchMock.mockImplementation(async (method: string) =>
    method === "GET"
      ? { ok: true, json: async () => ({ publicKey }) }
      : { ok: saved, status: saved ? 204 : 500 }
  );
  return render(<PrizeNotifications />);
}

const button = (name: string) => screen.findByRole("button", { name });

describe("PrizeNotifications", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    support.mockReturnValue("supported");
    getSubscription.mockResolvedValue(null);
    subscribe.mockResolvedValue(subscription);
    requestPermission.mockResolvedValue("granted");
  });

  it("subscribes only once asked to", async () => {
    setUp();
    const turnOn = await button("Notify Me When I Win");
    expect(requestPermission).not.toHaveBeenCalled();

    await userEvent.click(turnOn);
    await button("Turn Off");
    expect(subscribe).toHaveBeenCalledWith("key");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "POST",
      "/push/subscription",
      json,
      "token"
    );
  });

  it("explains how to undo a block", async () => {
    requestPermission.mockResolvedValue("denied");
    setUp();
    await userEvent.click(await button("Notify Me When I Win"));
    expect(await screen.findByText(/are blocked/)).toBeInTheDocument();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("undoes the subscription when the server won't save it", async () => {
    setUp({ saved: false });
    await userEvent.click(await button("Notify Me When I Win"));
    await waitFor(() => expect(toastNotificationsError).toHaveBeenCalled());
    expect(subscription.unsubscribe).toHaveBeenCalled();
    expect(await button("Notify Me When I Win")).toBeInTheDocument();
  });

  it("saves an existing subscription again, and can turn it off", async () => {
    getSubscription.mockResolvedValue(subscription);
    setUp({ permission: "granted" });
    const turnOff = await button("Turn Off");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "POST",
      "/push/subscription",
      json,
      "token"
    );

    await userEvent.click(turnOff);
    await button("Notify Me When I Win");
    expect(subscription.unsubscribe).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "DELETE",
      "/push/subscription",
      { endpoint: json.endpoint },
      "token"
    );
  });

  it("tells iPhone users to add the site to their home screen", async () => {
    support.mockReturnValue("needs-install");
    setUp();
    expect(await screen.findByText(/Add to Home Screen/)).toBeInTheDocument();
  });

  it("shows nothing when the server isn't set up for push", async () => {
    const { container } = setUp({ publicKey: null });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
