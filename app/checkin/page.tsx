import Image from "next/image";
import Link from "next/link";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import geekwayLogo from "@/public/geekwaylogo.png";
import Profile from "@/components/ui/profile";
import CheckinForm from "@/components/registration/checkin-form";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";
import { Convention, PermissionsResponse } from "@/types/models";

type SearchParams = Promise<{ con?: string | string[] }>;

async function getJson<T>(url: string): Promise<T> {
  const res = await backendFetch("GET", url);
  if (!res.ok) throw new Error(`Failed to load ${url} (HTTP ${res.status})`);
  return res.json();
}

/**
 * Conventions running right now that this user can check attendees in to, or
 * null if they couldn't be loaded. Mirrors the checks the backend enforces on
 * POST /con/:id/checkIn.
 */
async function getKioskConventions(): Promise<Convention[] | null> {
  try {
    const [permissions, conventions] = await Promise.all([
      getJson<PermissionsResponse>("/permissions/me"),
      getJson<Convention[]>("/con"),
    ]);

    const now = Date.now();
    return conventions.filter(
      (con) =>
        !con.cancelled &&
        Date.parse(con.startDate) <= now &&
        Date.parse(con.endDate) >= now &&
        (permissions.user.superAdmin ||
          permissions.conventions.some(
            (p) => p.conventionId === con.id && (p.kiosk || p.admin)
          ) ||
          permissions.organizations.some(
            (p) => p.organizationId === con.organizationId && (p.kiosk || p.admin)
          ))
    );
  } catch {
    return null;
  }
}

async function KioskCheckin({ con }: { con?: string | string[] }) {
  const conventions = await getKioskConventions();

  if (!conventions) {
    return <p>Check-in couldn&apos;t be loaded. Please refresh the page to try again.</p>;
  }

  if (conventions.length === 0) {
    return <p>This account isn&apos;t a check-in kiosk for a convention that&apos;s running right now.</p>;
  }

  const convention =
    conventions.length === 1 && !con
      ? conventions[0]
      : conventions.find((c) => String(c.id) === con);

  if (!convention) {
    return (
      <nav aria-label="Conventions" className="flex flex-col items-center gap-4">
        <p>Which convention is this kiosk for?</p>
        {conventions.map((c) => (
          <Link key={c.id} href={`/checkin?con=${c.id}`} className="underline hover:text-gwgreen">
            {c.name}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <>
      <h1>{convention.name}</h1>

      <p>Check in to be eligible for door prizes! You can also check in by scanning the QR code on your badge.</p>

      <Auth0Provider>
        <CheckinForm conventionId={convention.id} />
      </Auth0Provider>

      <p>Enter your Play and Win plays and view the game library status at Geekway.</p>
    </>
  );
}

export default async function CheckinPage(props: { searchParams: SearchParams }) {
  const { con } = await props.searchParams;
  const session = await auth0.getSession();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start gap-8 p-8 pt-16 md:p-12 md:pt-12">
      <Image
        src={geekwayLogo}
        width={500}
        height={436}
        alt="Geekway to the West Pride Logo"
        className="h-auto w-full max-w-[250px]"
      />

      {session?.user ? (
        // Called rather than rendered, so the page is one async component.
        await KioskCheckin({ con })
      ) : (
        <Profile returnTo="/checkin" />
      )}
    </main>
  );
}
