import { auth0 } from "@/lib/auth0";
import React from "react";
import { SignOut } from "@/components/auth/signout-client";
import { SignIn } from "@/components/auth/signin";
import Image from "next/image";
import Link from "next/link";
import { SignUp } from "../auth/signup";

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

  return (
    <div className="flex flex-col items-center">
      <div className="flex justify-center items-center">
        <Image
          src={session.user.picture ?? ""}
          width={50}
          height={50}
          alt="Profile Picture"
        />
        <h1 className="p-5">{session.user.email}</h1>
      </div>
      <div className="flex justify-center items-center">
        <Link href="/dashboard" className="p-5 hover:text-gwgreen">Dashboard</Link>
        <SignOut />
      </div>
    </div>
  );
}
