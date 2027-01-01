import { useAuthRequest } from "@/utilities/swr/useAuthRequest";
import { LibrarianCheckOut } from "@/types/models";
import useSWR from "swr";

class LibrarianError extends Error {
  constructor(readonly status: number) {
    super(`Librarian request failed: ${status}`);
  }
}

/** Sends requests to a convention's librarian routes. */
export function useLibrarianRequest(conventionId: number) {
  const { request: send, token } = useAuthRequest();

  const request = (method: string, path: string, body?: unknown) =>
    send(method, `/librarian/con/${conventionId}${path}`, body);

  return { request, token };
}

/** One of the lists of games that are out, kept current by polling. */
export function useLibrarianCheckOuts(
  conventionId: number,
  list: "recent" | "longest",
  refreshInterval: number
) {
  const { request, token } = useLibrarianRequest(conventionId);

  const { data, error, mutate } = useSWR<LibrarianCheckOut[]>(
    token ? ["GET", `/librarian/con/${conventionId}/checkOuts/${list}`, token] : null,
    async () => {
      const res = await request("GET", `/checkOuts/${list}`);
      if (!res.ok) throw new LibrarianError(res.status);
      return res.json();
    },
    {
      refreshInterval,
      // A new access token changes the key; keep showing the list meanwhile.
      keepPreviousData: true,
      shouldRetryOnError: (err) =>
        !(err instanceof LibrarianError && err.status === 403),
    }
  );

  return {
    checkOuts: data,
    error,
    isForbidden: error instanceof LibrarianError && error.status === 403,
    mutate,
  };
}
