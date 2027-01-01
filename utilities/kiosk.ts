/**
 * Whether a path is the Play and Win kiosk. Attendees use it on a shared device,
 * so it goes without the sidebar and breadcrumbs, which lead elsewhere.
 */
export const isPlayAndWinKiosk = (pathname: string | null) =>
  /^\/dashboard\/convention\/[^/]+\/playandwin\/?$/.test(pathname ?? "");
