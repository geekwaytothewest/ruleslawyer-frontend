import Image from "next/image";
import { redirect } from "next/navigation";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import geekgayLogo from "@/public/geekwaylogo.png";
import Profile from "@/components/ui/profile";
import RegistrationForm from "@/components/registration/registration-form";
import { auth0 } from "@/lib/auth0";
import backendFetch from "@/utilities/backendFetch";
import { Attendee } from "@/types/models";

type Params = Promise<{ qrCode: string }>;

/**
 * Whether the scanned QR code belongs to a badge already linked to this user.
 * Any failure (network, non-2xx, bad JSON) returns false so the user still
 * gets the registration form rather than an error page.
 */
async function isAlreadyRegistered(qrCode: string) {
  try {
    // "me" is the signed-in user (see the badges page).
    const res = await backendFetch("GET", "/user/me/badges");
    if (!res.ok) return false;
    const badges: Attendee[] = await res.json();
    return badges.some((badge) => badge.registrationCode === qrCode);
  } catch {
    return false;
  }
}

export default async function QrCodePage(props: { params: Params }) {
  // Next already URL-decodes route params — no manual decode needed.
  const { qrCode } = await props.params;
  const session = await auth0.getSession();

  // redirect() works by throwing, so keep it outside the try/catch above.
  if (session?.user && (await isAlreadyRegistered(qrCode))) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start gap-8 p-8 pt-16 md:p-12 md:pt-12">
      <Image
        src={geekgayLogo}
        width={500}
        height={436}
        alt="Geekway to the West Pride Logo"
        className="h-auto w-full max-w-[250px]"
      />

      <h1>The official Geekway Convention App</h1>

      {session?.user ? (
        <Auth0Provider>
          <RegistrationForm qrCode={qrCode} />
        </Auth0Provider>
      ) : (
        <Profile returnTo={`/qr/${encodeURIComponent(qrCode)}`} />
      )}

      <h1>Enter your Play and Win plays and view the game library status at Geekway.</h1>
    </main>
  );
}
