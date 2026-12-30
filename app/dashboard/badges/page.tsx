import { auth0 } from "@/lib/auth0";
import BadgeCard from "@/components/attendee/badge-card";
import { AttendeeWithConvention } from "@/types/models";
import backendFetch from "@/utilities/backendFetch";

export default async function Badges() {
  const session = await auth0.getSession();

  if (!session?.user) {
    return <p>Sign in to see your badges.</p>;
  }

  // "me" is the signed-in user, found by their Auth0 sub: the session's
  // email can differ from the one the backend has on file.
  const res = await backendFetch("GET", "/user/me/badges");
  if (!res.ok) {
    // Let the dashboard error boundary show its retry page rather than
    // rendering an error body as if the user had no badges.
    throw new Error(`Failed to load badges (HTTP ${res.status})`);
  }

  // Most recent convention first, as the API sends them.
  const badges: AttendeeWithConvention[] = await res.json();

  return (
    <div className="flex flex-col gap-10 pb-10">
      <h1 id="badges">Your Badges</h1>

      <section aria-labelledby="badges">
        {badges.length > 0 ? (
          <div>
            <p>To add a badge, scan the QR code on the back of your badge when you pick it up at the convention.</p>
            <p>You can have only one badge connected per convention.</p>

            <br/>

            <div className="flex flex-wrap gap-5">
              {badges.map((b) => (
                <BadgeCard key={b.id} badge={b} />
              ))}
            </div>
          </div>
        ) : (
          <p>No badges linked to your account yet. Scan the QR code on the back of your badge when you pick it up at the convention.</p>
        )}
      </section>
    </div>
  );
}
