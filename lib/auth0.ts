import { Auth0Client } from "@auth0/nextjs-auth0/server"
import { onCallback } from "@/lib/auth-callback"

export const auth0 = new Auth0Client({
  onCallback,
  authorizationParameters: {
    audience: process.env.AUTH0_AUDIENCE,
  },
  session: {
    // In seconds. The SDK defaults (1 day idle, 3 days total) sign people out
    // mid-convention. Keep these below the refresh token lifetimes in
    // ruleslawyer-infra/auth0/tenant.yaml (15 days idle, 30 days total).
    inactivityDuration: 7 * 24 * 60 * 60,
    absoluteDuration: 14 * 24 * 60 * 60,
    // Force the session cookie Path to "/". auth0 4.22 omits Path on the *chunked*
    // session cookies (__session__0/__session__1), so the browser defaults their
    // path to "/auth" (the callback's directory) and never sends them to
    // /dashboard/* — making getSession() return null on every app page.
    cookie: {
      path: "/",
    },
  },
})
