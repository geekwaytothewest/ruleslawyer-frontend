import { formatDateTime, formatDuration } from "@/utilities/formatTime";

describe("formatDateTime", () => {
  it("formats in convention (Central) time, whatever the device zone", () => {
    // 15:00 UTC in April is 10:00 CDT. (\s: ICU puts a narrow no-break space
    // before the day period.)
    expect(formatDateTime("2026-04-10T15:00:00Z")).toMatch(
      /^Apr 10, 2026, 10:00\sAM$/
    );
  });

  it("follows daylight saving: January is CST", () => {
    expect(formatDateTime("2026-01-10T15:00:00Z")).toMatch(
      /^Jan 10, 2026, 9:00\sAM$/
    );
  });
});

describe("formatDuration", () => {
  const MIN = 60_000;

  it("says 'less than a minute' under one minute", () => {
    expect(formatDuration(59_999)).toBe("less than a minute");
  });

  it("clamps negative spans (clock skew) to zero", () => {
    expect(formatDuration(-5 * MIN)).toBe("less than a minute");
  });

  it("shows minutes only under an hour", () => {
    expect(formatDuration(45 * MIN + 30_000)).toBe("45m");
  });

  it("shows hours and minutes under a day", () => {
    expect(formatDuration(125 * MIN)).toBe("2h 5m");
  });

  it("shows days, hours and minutes past a day", () => {
    expect(formatDuration((24 * 60 + 3 * 60) * MIN)).toBe("1d 3h 0m");
  });
});
