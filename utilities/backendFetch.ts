import { auth0 } from "@/lib/auth0";

/**
 * Every user's server-side fetch reaches the API (through CloudFront) from
 * this app's one ECS task IP, so the WAF's per-IP rate limit would add them
 * all together. Sending this secret header makes WAF skip that limit; the
 * backend's per-user limits still apply via the user's token. Must match
 * FRONTEND_SERVER_HEADER in ruleslawyer-infra network-stack.
 *
 * ECS injects the value as FRONTEND_SERVER_TOKEN. Unset (local dev, envs
 * without a WAF) → no header. Keep the name without a NEXT_PUBLIC_ prefix:
 * those get copied into the browser bundle.
 */
const FRONTEND_SERVER_HEADER = "X-Frontend-Server-Token";

export default async function backendFetch(
  method: string,
  url: string,
  body?: unknown
) {
  const { token } = await auth0.getAccessToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
  const serverToken = process.env.FRONTEND_SERVER_TOKEN;
  if (serverToken) headers[FRONTEND_SERVER_HEADER] = serverToken;

  return fetch(process.env.API_URL + url, {
    method: method,
    headers,
    body: body ? JSON.stringify(body) : null,
  });
}
