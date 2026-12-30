import type { Metadata } from "next";
import { loginUrl, returnToParam } from "@/components/auth/login-url";

export const metadata: Metadata = {
  title: "Sign-In Problem - Geekway to the West",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Where the login callback sends any failure other than an unverified email. */
export default async function LoginErrorPage(props: { searchParams: SearchParams }) {
  const { returnTo } = await props.searchParams;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-start gap-6 p-8 pt-16 text-center">
      <h1 className="text-2xl text-gwgreen">We couldn&apos;t sign you in</h1>
      <p className="max-w-prose">
        The sign-in may have timed out. Please try again, and if it keeps happening, email{" "}
        <a href="mailto:support@geekway.com" className="underline hover:text-gwgreen">support@geekway.com</a>.
      </p>
      <a href={loginUrl(returnToParam(returnTo))} className="text-xl underline hover:text-gwgreen">
        Try again
      </a>
    </main>
  );
}
