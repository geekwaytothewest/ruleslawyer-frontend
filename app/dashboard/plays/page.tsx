import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";
import CheckOutCard from "@/components/checkout/checkout-card";
import PlayCard from "@/components/play/play-card";
import AutoRefresh from "@/components/ui/auto-refresh";
import {
  CheckOutsAndPlays,
  CheckOutWithCopy,
  PlayWithCheckOut,
} from "@/types/models";

function CheckOutSection({
  id,
  title,
  checkOuts,
}: {
  id: string;
  title: string;
  checkOuts: CheckOutWithCopy[];
}) {
  if (checkOuts.length === 0) return null;

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-5">
        {title}
      </h2>
      <div className="flex flex-wrap gap-5">
        {checkOuts.map((c) => (
          <CheckOutCard key={c.id} checkOut={c} />
        ))}
      </div>
    </section>
  );
}

export default async function Plays() {
  const session = await auth0.getSession();
  const email = session?.user.email;

  if (!email) {
    return <p>Sign in to see your plays.</p>;
  }

  const res = await backendFetch(
    "GET",
    "/user/" + encodeURIComponent(email) + "/checkOutsAndPlays"
  );
  if (!res.ok) {
    // Let the dashboard error boundary show its retry page rather than
    // rendering an error body as if it were an empty history.
    throw new Error(`Failed to load plays (HTTP ${res.status})`);
  }
  const { checkOuts, plays }: CheckOutsAndPlays = await res.json();

  // Submitted checkouts are never listed: once submitted, the session shows up
  // under Plays instead. Both lists arrive newest first.
  const unsubmitted = checkOuts.filter((c) => !c.submitted);
  const checkedOut = unsubmitted.filter((c) => c.checkIn === null);
  const checkedIn = unsubmitted.filter((c) => c.checkIn !== null);

  // Group plays by convention. Map keeps insertion order and plays arrive
  // newest first, so the most recent convention leads and each group stays
  // newest first.
  const playsByConvention = new Map<
    number,
    { name: string; plays: PlayWithCheckOut[] }
  >();
  for (const p of plays) {
    const con = p.attendee.convention;
    const group = playsByConvention.get(con.id);
    if (group) {
      group.plays.push(p);
    } else {
      playsByConvention.set(con.id, { name: con.name, plays: [p] });
    }
  }

  return (
    <div className="flex flex-col gap-10 pb-10">
      {/* Re-fetch every minute so a game checked in at the library moves
          sections, and new plays appear, without a reload. */}
      <AutoRefresh intervalMs={60_000} />

      <h1>Your Plays</h1>

      <CheckOutSection id="checked-out" title="Checked Out" checkOuts={checkedOut} />

      <CheckOutSection
        id="checked-in"
        title="Checked In, Not Yet Submitted"
        checkOuts={checkedIn}
      />

      <section aria-labelledby="plays">
        <h2 id="plays" className="mb-5">
          Plays
        </h2>
        {plays.length > 0 ? (
          <div className="flex flex-col gap-8">
            {[...playsByConvention].map(([conId, group]) => (
              <section key={conId} aria-labelledby={`plays-con-${conId}`}>
                <h3 id={`plays-con-${conId}`} className="font-bold mb-3">
                  {group.name}
                </h3>
                <div className="flex flex-wrap gap-5">
                  {group.plays.map((p) => (
                    <PlayCard key={p.id} play={p} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <p>No plays recorded yet.</p>
        )}
      </section>
    </div>
  );
}
