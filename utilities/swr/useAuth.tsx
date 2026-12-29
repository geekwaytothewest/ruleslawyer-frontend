"use client";

import { useUser } from "@auth0/nextjs-auth0";
import useSWR from "swr";
import { loginUrl } from "@/components/auth/login-url";

class TokenError extends Error {
  constructor(readonly status: number) {
    super(`Access token request failed: ${status}`);
  }
}

async function fetchToken(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new TokenError(res.status);
  return res.json();
}

const needsLogin = (error: unknown) =>
  error instanceof TokenError && error.status === 401;

/** Sign in again, then come back to the current page. */
function redirectToLogin() {
  const { pathname, search } = window.location;
  // loginUrl adds the basePath itself, so strip it here.
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  window.location.href = loginUrl(pathname.slice(basePath.length) + search);
}

export function useAuth() {
  const { user, isLoading } = useUser();
  const { data: tokenData, mutate } = useSWR(
    // Auth0 SDK's built-in access-token endpoint (under /auth/*). NOT /api/* —
    // at the apex, CloudFront routes /api/* to the backend, so a dashboard route
    // there would be unreachable. Returns { token, scope, expires_at }.
    user ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/auth/access-token` : null,
    fetchToken,
    {
      revalidateOnFocus: false,
      dedupingInterval: 300000,
      // A 401 means the session can't produce a token (e.g. it expired and
      // couldn't be refreshed), so retrying won't help; other errors may pass.
      shouldRetryOnError: (error) => !needsLogin(error),
      onError: (error) => {
        if (needsLogin(error)) redirectToLogin();
      },
    }
  );

  return {
    data: { token: tokenData?.token, user: user },
    status: isLoading ? "loading" : user ? "authenticated" : "unauthenticated",
    /** Fetch the access token again, for pages left open until theirs expires. */
    refreshToken: async (): Promise<string | undefined> =>
      (await mutate())?.token,
  };
}
