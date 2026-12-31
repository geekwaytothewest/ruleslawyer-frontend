import { auth0 } from "@/lib/auth0";
import React from "react";
import { SignOut } from "@/components/auth/signout-client";
import { SignIn } from "@/components/auth/signin";
import Image from "next/image";
import Link from "next/link";
import { SignUp } from "../auth/signup";

/**
 * The username from the access token's `user_username` claim, which the Auth0
 * login Action sets and the backend saves its own copy from. It isn't on
 * session.user: Auth0 leaves it off the ID token. Social sign-ins have none.
 * Only for display: the token's signature isn't checked here.
 */
function getUsername(accessToken?: string): string | null {
  try {
    const payload = accessToken!.split(".")[1];
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof claims.user_username === "string" ? claims.user_username : null;
  } catch {
    // Not a readable JWT. Not worth failing the page over.
    return null;
  }
}

export default async function Profile({
  returnTo,
}: {
  /** App path (without basePath) to land on after signing in. Defaults to /dashboard. */
  returnTo?: string;
} = {}) {
  const session = await auth0.getSession();

  if (!session?.user) {
    return (
      <div className="text-center">
        <div className="flex flex-wrap justify-center gap-x-12 gap-y-4">
          <SignIn returnTo={returnTo} />
          <SignUp returnTo={returnTo} />
        </div>
        <p className="pt-4 text-sm">
          You must be 13 or older to register. See our{" "}
          <Link href="/privacy" className="underline hover:text-gwgreen">Privacy Policy</Link>.
        </p>
      </div>
    );
  }

  const username = getUsername(session.tokenSet?.accessToken);

  return (
    <div className="flex flex-col items-center">
      <div className="flex justify-center items-center">
        <Image
          src={session.user.picture ?? ""}
          width={50}
          height={50}
          alt="Profile Picture"
        />
        <div className="p-5">
          <h1>{session.user.name}</h1>
          {username && <p>{username}</p>}
        </div>
      </div>
      <div className="flex justify-center items-center">
        <Link href="/dashboard" className="p-5 hover:text-gwgreen">Dashboard</Link>
        <SignOut />
      </div>
    </div>
  );
}
