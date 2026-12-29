import type { Metadata } from "next";
import Image from "next/image";
import { loginUrl, returnToParam } from "@/components/auth/login-url";
import geekwayLogo from "@/public/geekwaylogo.png";

export const metadata: Metadata = {
  title: "Verify Your Email - Geekway to the West",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const linkClass = "underline hover:text-gwgreen";

/**
 * Reached two ways: from the login callback when the email isn't verified yet,
 * and from the link in Auth0's verification email, whose "Redirect To" adds
 * `success` and `message`. `message` isn't shown, since anyone can set it.
 */
export default async function VerifyEmailPage(props: { searchParams: SearchParams }) {
  const { returnTo, success } = await props.searchParams;
  const continueUrl = loginUrl(returnToParam(returnTo));

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start gap-6 p-8 pt-16 text-center md:p-12 md:pt-12">
      <Image
        src={geekwayLogo}
        width={500}
        height={436}
        alt="Geekway to the West Logo"
        className="h-auto w-full max-w-[250px]"
      />

      {success === "true" ? (
        <>
          <h1 className="text-2xl text-gwgreen">Your email is verified</h1>
          <a href={continueUrl} className={`text-xl ${linkClass}`}>Continue to sign in</a>
        </>
      ) : (
        <>
          {success === "false" ? (
            <>
              <h1 className="text-2xl text-gwgreen">That link didn&apos;t work</h1>
              <p className="max-w-prose">
                It may have expired or already been used. If you&apos;ve used it before, your
                email may already be verified, so try continuing.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl text-gwgreen">Verify your email to finish signing in</h1>
              <p className="max-w-prose">
                Your account is created, but your email address isn&apos;t verified yet. Open the
                link in the email we sent you, then come back here and continue. If you
                don&apos;t see it, check your spam folder.
              </p>
            </>
          )}
          <a href={continueUrl} className={`text-xl ${linkClass}`}>I&apos;ve verified, continue</a>
          <p className="max-w-prose text-sm">
            Wrong address?{" "}
            {/* Ends the Auth0 session too, or signing in could reuse this account. */}
            <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/auth/logout`} className={linkClass}>
              Start over with a different email
            </a>
            . Need a new link? Email{" "}
            <a href="mailto:geekway@geekway.com" className={linkClass}>geekway@geekway.com</a>.
          </p>
        </>
      )}
    </main>
  );
}
