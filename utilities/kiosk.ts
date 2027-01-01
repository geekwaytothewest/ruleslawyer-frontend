/**
 * Whether a path is the Play and Win kiosk. Attendees use it on a shared device,
 * so it goes without the sidebar and breadcrumbs, which lead elsewhere.
 */
export const isPlayAndWinKiosk = (pathname: string | null) =>
  /^\/dashboard\/convention\/[^/]+\/playandwin\/?$/.test(pathname ?? "");

/**
 * Whether a path is a kiosk that attendees use on a shared device, where a link
 * would leave the next person on some other page.
 */
export const isAttendeeKiosk = (pathname: string | null) =>
  isPlayAndWinKiosk(pathname) || /^\/checkin\/?$/.test(pathname ?? "");
