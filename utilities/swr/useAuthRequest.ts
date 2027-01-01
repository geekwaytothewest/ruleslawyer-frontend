import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";

/**
 * Sends requests as the signed-in user. Kiosk pages stay open for days, so the
 * access token can expire; then this gets a new one and tries again.
 */
export function useAuthRequest() {
  const session = useAuth();
  const token = session.data.token;

  const request = async (method: string, url: string, body?: unknown) => {
    const send = (t?: string) => frontendFetch(method, url, body ?? null, t);
    const res = await send(token);
    return res.status === 401 ? send(await session.refreshToken()) : res;
  };

  return { request, token };
}
