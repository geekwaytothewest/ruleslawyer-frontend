import { render } from "@testing-library/react";
import { useRouter } from "next/navigation";
import AutoRefresh from "@/components/ui/auto-refresh";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));

const refresh = jest.fn();
(useRouter as jest.Mock).mockReturnValue({ refresh });

let visibility: DocumentVisibilityState = "visible";
Object.defineProperty(document, "visibilityState", {
  configurable: true,
  get: () => visibility,
});

describe("AutoRefresh", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    refresh.mockClear();
    visibility = "visible";
  });
  afterEach(() => jest.useRealTimers());

  it("refreshes the page's server data every minute by default", () => {
    render(<AutoRefresh />);

    jest.advanceTimersByTime(59_999);
    expect(refresh).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("honors a custom interval", () => {
    render(<AutoRefresh intervalMs={5_000} />);
    jest.advanceTimersByTime(5_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("skips refreshes while the tab is hidden and resumes when visible", () => {
    render(<AutoRefresh />);

    visibility = "hidden";
    jest.advanceTimersByTime(120_000);
    expect(refresh).not.toHaveBeenCalled();

    visibility = "visible";
    jest.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("stops refreshing when unmounted", () => {
    const { unmount } = render(<AutoRefresh />);
    unmount();
    jest.advanceTimersByTime(120_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
