import { NextResponse, type NextRequest } from "next/server";
import { auth0 } from "@/lib/auth0";
import { loginUrl } from "@/components/auth/login-url";

const isUnder = (pathname: string, root: string) =>
  pathname === root || pathname.startsWith(`${root}/`);

// Next 16 renamed the middleware file convention to `proxy`. It must be a NAMED
// `proxy` export taking the standard Request — a default export is NOT invoked
// by Next 16's proxy layer, so auth0.middleware would never run and no session
// cookie gets set (every authenticated page sees "no session").
export async function proxy(request: NextRequest) {
  const response = await auth0.middleware(request);

  // Only these pages call the backend while rendering (see backendFetch).
  const { pathname, search } = request.nextUrl; // pathname excludes basePath
  const isDashboard = isUnder(pathname, "/dashboard");
  if (!isDashboard && !isUnder(pathname, "/qr")) return response;

  const toLogin = () =>
    NextResponse.redirect(new URL(loginUrl(pathname + search), request.url));

  if (!(await auth0.getSession(request))) {
    // /qr has its own signed-out view, with sign-in and register buttons.
    return isDashboard ? toLogin() : response;
  }

  // The session cookie can outlive the access token inside it. Refresh the
  // token here because server components can't set cookies: a refresh during
  // render is thrown away, and with rotating refresh tokens that leaves the
  // cookie holding a used one, so the next refresh fails. Cookies set on this
  // response are also what the page being rendered sees.
  try {
    await auth0.getAccessToken(request, response);
  } catch (error) {
    // Expired, and it couldn't be refreshed: only signing in again fixes that.
    // (Matched by name so the SDK's error classes aren't needed in tests.)
    if (error instanceof Error && error.name === "AccessTokenError") {
      return toLogin();
    }
    // Anything else (e.g. Auth0 unreachable) is left to the page's error
    // boundary, where retrying can help.
    console.error(error);
  }

  return response;
}

// Auth0 v4 requires its middleware to run on (almost) ALL routes — not just
// /auth/* — so it can read and refresh the rolling session and expose it to
// `getSession()` in server components.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
