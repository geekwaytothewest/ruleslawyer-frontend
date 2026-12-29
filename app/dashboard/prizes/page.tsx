import { auth0 } from "@/lib/auth0";
import PrizeCard from "@/components/prize/prize-card";
import PrizeNotifications from "@/components/prize/prize-notifications";
import AutoRefresh from "@/components/ui/auto-refresh";
import { Prize } from "@/types/models";
import backendFetch from "@/utilities/backendFetch";

export default async function Prizes() {
  const session = await auth0.getSession();

  if (!session?.user) {
    return <p>Sign in to see your prizes.</p>;
  }

  // "me" is the signed-in user (see the badges page). The backend sends only
  // wins from certified draws.
  const res = await backendFetch("GET", "/user/me/prizes");
  if (!res.ok) {
    // Let the dashboard error boundary show its retry page rather than telling
    // a winner they have no prizes.
    throw new Error(`Failed to load prizes (HTTP ${res.status})`);
  }
  const prizes: Prize[] = await res.json();

  // Prizes arrive newest first and Map keeps insertion order, so the
  // convention with the latest prize leads.
  const byConvention = new Map<number, { name: string; prizes: Prize[] }>();
  for (const prize of prizes) {
    const { id, name } = prize.attendee.convention;
    const group = byConvention.get(id);
    if (group) {
      group.prizes.push(prize);
    } else {
      byConvention.set(id, { name, prizes: [prize] });
    }
  }

  return (
    <div className="flex flex-col gap-10 pb-10">
      {/* Re-fetch every minute so prizes appear once their draw is certified. */}
      <AutoRefresh intervalMs={60_000} />

      <h1>Your Prizes</h1>

      <PrizeNotifications />

      {prizes.length > 0 ? (
        [...byConvention].map(([id, group]) => (
          <section key={id} aria-labelledby={`prizes-con-${id}`}>
            <h2 id={`prizes-con-${id}`} className="mb-5">
              {group.name}
            </h2>
            <div className="flex flex-wrap gap-5">
              {group.prizes.map((prize) => (
                <PrizeCard key={prize.id} prize={prize} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <p>No prizes yet. Anything you win shows up here once the drawing is final.</p>
      )}
    </div>
  );
}
