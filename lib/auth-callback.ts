import { NextResponse } from "next/server";
import type { Auth0ClientOptions } from "@auth0/nextjs-auth0/types";

type OnCallback = NonNullable<Auth0ClientOptions["onCallback"]>;

/**
 * True when the tenant's post-login Action refused the login because the email
 * isn't verified (ruleslawyer-infra/auth0/actions/add-user-claims.js). Auth0
 * always reports a denial as `access_denied`, so the reason is only in the
 * description. The second pattern matches the Action's wording from before it
 * had the `email_not_verified` prefix.
 */
function isEmailNotVerified(cause: unknown): boolean {
  const { code, message } = (cause ?? {}) as { code?: string; message?: string };
  return (
    code === "access_denied" &&
    /^email_not_verified\b|^please verify your email/i.test(message ?? "")
  );
}

/**
 * Finishes the Auth0 callback. Without this the SDK answers every failed login
 * with a bare plain-text 500.
 */
export const onCallback: OnCallback = async (error, ctx) => {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  // The SDK passes an empty context when the login state is missing or expired.
  const { origin } = new URL(ctx.appBaseUrl ?? process.env.APP_BASE_URL ?? "");

  // returnTo carries the basePath (see loginUrl); app paths here don't.
  let returnTo = ctx.returnTo || "/";
  if (basePath && (returnTo === basePath || returnTo.startsWith(`${basePath}/`))) {
    returnTo = returnTo.slice(basePath.length) || "/";
  }

  // Appended to the origin, not resolved against it, so it can't leave the site.
  const redirectTo = (path: string) =>
    NextResponse.redirect(new URL(`${origin}${basePath}${path}`));

  if (!error) return redirectTo(returnTo);

  const query = ctx.returnTo ? `?${new URLSearchParams({ returnTo })}` : "";
  if (isEmailNotVerified(error.cause)) return redirectTo(`/verify-email${query}`);

  console.error("Auth0 login failed", error.code, error.message, error.cause);
  return redirectTo(`/login-error${query}`);
};
