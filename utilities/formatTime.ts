import { DateFormatter } from "@internationalized/date";

// Library timestamps are shown in the convention's local time, as elsewhere in
// the app, so they read the same whatever the viewer's device is set to.
const dateTimeFormatter = new DateFormatter("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Chicago",
});

/** An ISO timestamp from the API, e.g. "Apr 10, 2026, 10:00 AM". */
export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

/** A length of time to the minute, e.g. "45m", "2h 5m", "1d 3h 0m". */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  if (totalMinutes === 0) return "less than a minute";

  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}
