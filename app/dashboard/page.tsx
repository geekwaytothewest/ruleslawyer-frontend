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
 * Where the dashboard opens. Librarians go to the kiosk of the running
 * convention that started last, and everyone else to their plays. When nothing
 * is running, librarians without a badge get the conventions list, since the
 * sidebar hides the plays tab from them.
 */
async function getLandingPath(): Promise<string> {
  try {
    const { conventions, organizations, hasBadges } =
      await getJson<PermissionsResponse>("/permissions/me");

    // Most users aren't librarians, so they skip loading the conventions.
    if (![...conventions, ...organizations].some((p) => p.librarian)) return PLAYS;

    const now = Date.now();
    const [latest] = (await getJson<Convention[]>("/con"))
      .filter(
        (con) =>
          !con.cancelled &&
          Date.parse(con.startDate) <= now &&
          Date.parse(con.endDate) >= now &&
          (conventions.some((p) => p.conventionId === con.id && p.librarian) ||
            organizations.some(
              (p) => p.organizationId === con.organizationId && p.librarian
            ))
      )
      .sort((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate));

    if (latest) return `/dashboard/convention/${latest.id}/librarian`;
    return hasBadges === false ? "/dashboard/conventions" : PLAYS;
  } catch {
    return PLAYS;
  }
}

export default async function Dashboard() {
  // redirect() works by throwing, so keep it outside the try/catch above.
  redirect(await getLandingPath());
}
