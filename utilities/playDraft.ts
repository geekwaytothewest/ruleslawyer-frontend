// A play that's been started but not submitted, kept in this browser's local
// storage so leaving the entry page doesn't lose it. Storage can be missing,
// full or blocked, and what's in it can't be trusted to be well formed; a
// draft is only a convenience, so any trouble reads as not having one.

export interface EnteredPlayer {
  attendeeId: number;
  badgeName: string;
  badgeNumber: string;
  rating: number | null;
  wantToWin: boolean;
}

const KEY_PREFIX = "play-draft:";
const draftKey = (checkOutId: number) => KEY_PREFIX + checkOutId;

function isEnteredPlayer(p: unknown): p is EnteredPlayer {
  if (typeof p !== "object" || p === null) return false;
  const { attendeeId, badgeName, badgeNumber, rating, wantToWin } =
    p as Record<string, unknown>;
  return (
    Number.isInteger(attendeeId) &&
    typeof badgeName === "string" &&
    typeof badgeNumber === "string" &&
    (rating === null || [1, 2, 3, 4, 5].includes(rating as number)) &&
    typeof wantToWin === "boolean"
  );
}

export function loadPlayDraft(checkOutId: number): EnteredPlayer[] | null {
  try {
    const draft: unknown = JSON.parse(
      localStorage.getItem(draftKey(checkOutId)) ?? "null"
    );
    return Array.isArray(draft) && draft.every(isEnteredPlayer) ? draft : null;
  } catch {
    return null;
  }
}

export function savePlayDraft(checkOutId: number, players: EnteredPlayer[]) {
  try {
    localStorage.setItem(draftKey(checkOutId), JSON.stringify(players));
  } catch {
    // The form still works, it just won't be remembered.
  }
}

export function clearPlayDraft(checkOutId: number) {
  try {
    localStorage.removeItem(draftKey(checkOutId));
  } catch {
    // Nothing could have been saved either.
  }
}

// Drafts name other attendees, so signing out leaves none behind for whoever
// uses this browser next.
export function clearAllPlayDrafts() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(KEY_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Signing out matters more.
  }
}
