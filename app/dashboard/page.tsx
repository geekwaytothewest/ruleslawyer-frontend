import { redirect } from "next/navigation";
import backendFetch from "@/utilities/backendFetch";
import { Convention, PermissionsResponse } from "@/types/models";

const PLAYS = "/dashboard/plays";

async function getJson<T>(url: string): Promise<T> {
  const res = await backendFetch("GET", url);
  if (!res.ok) throw new Error(`Failed to load ${url} (HTTP ${res.status})`);
  return res.json();
}

/**
 * Where the dashboard opens. Librarians go to the library desk of the running
 * convention that started last, and kiosk accounts to its Play and Win kiosk.
 * Someone with the kiosk role and a badge is an attendee too, so they go to
 * their plays, like everyone else. When nothing is running, librarians and
 * kiosks without a badge have no plays either, so they get the conventions list.
 */
async function getLandingPath(): Promise<string> {
  try {
    const { conventions, organizations, hasBadges } =
      await getJson<PermissionsResponse>("/permissions/me");

    const hasRole = (role: "librarian" | "kiosk") =>
      [...conventions, ...organizations].some((p) => p[role]);
    // Older backends leave hasBadges out, which doesn't mean there are none.
    const isKiosk = hasBadges === false && hasRole("kiosk");

    // Most users are neither, so they skip loading the conventions.
    if (!hasRole("librarian") && !isKiosk) return PLAYS;

    const now = Date.now();
    const running = (await getJson<Convention[]>("/con"))
      .filter(
        (con) =>
          !con.cancelled &&
          Date.parse(con.startDate) <= now &&
          Date.parse(con.endDate) >= now
      )
      .sort((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate));
    const latestFor = (role: "librarian" | "kiosk") =>
      running.find(
        (con) =>
          conventions.some((p) => p.conventionId === con.id && p[role]) ||
          organizations.some(
            (p) => p.organizationId === con.organizationId && p[role]
          )
      );

    const desk = latestFor("librarian");
    if (desk) return `/dashboard/convention/${desk.id}/librarian`;
    const kiosk = isKiosk ? latestFor("kiosk") : undefined;
    if (kiosk) return `/dashboard/convention/${kiosk.id}/playandwin`;
    return hasBadges === false ? "/dashboard/conventions" : PLAYS;
  } catch {
    return PLAYS;
  }
}

export default async function Dashboard() {
  // redirect() works by throwing, so keep it outside the try/catch above.
  redirect(await getLandingPath());
}
