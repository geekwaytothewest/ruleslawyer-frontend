import frontendFetch from "@/utilities/frontendFetch";
import { useAuth } from "@/utilities/swr/useAuth";
import { PermissionsResponse } from "@/types/models";
import useSWR from "swr";

export default function usePermissions({
  // When false, the SWR key is null so this consumer opens NO subscription/fetch
  // and never re-renders on revalidation. Lets components that already know their
  // permission state (e.g. a card handed a readOnly prop by its parent) avoid N
  // duplicate /permissions subscriptions.
  enabled = true,
}: { enabled?: boolean } = {}) {
  const session = useAuth();

  const combined = useSWR<PermissionsResponse>(
    // "me" is the signed-in user, found by their Auth0 sub: the session's
    // email can differ from the one the backend has on file. The token in the
    // key keeps one user's cached permissions from serving another.
    enabled && session?.data?.user && session?.data?.token
      ? ["GET", "/permissions/me", session?.data?.token]
      : null,
    ([method, url, token]: [string, string, string]) =>
      frontendFetch(method, url, null, token).then((res) => res.json())
  );

  const permissions = {
    user: { data: combined.data?.user },
    organizations: { data: combined.data?.organizations ?? [] },
    conventions: { data: combined.data?.conventions ?? [] },
    hasBadges: combined.data?.hasBadges,
  };

  // combined.isLoading only covers the permissions request itself. While auth is
  // still resolving (Auth0 loading the user, then the access-token fetch), the SWR
  // key above is null, so combined.isLoading is false and consumers would render
  // empty data with no loading indicator. Treat that window as loading too.
  const isLoading =
    enabled &&
    (session.status === "loading" ||
      (session.status === "authenticated" && !session?.data?.token) ||
      combined.isLoading);

  return {
    permissions: permissions,
    isLoading: isLoading,
    isError: {
      userError: combined.error,
      organizationsError: combined.error,
      conventionsError: combined.error,
    },
  };
}
