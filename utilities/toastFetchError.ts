import { toast } from "@heroui/react";

function toastError(title: string, description: string) {
  // HeroUI v3: addToast({title, description, color}) -> toast(title, {description, variant}).
  toast(title, { description, variant: "danger" });
}

// A 401 from the JwtAuthGuard means the request isn't authenticated: the Bearer
// token was missing, malformed, expired, or failed signature/audience/issuer
// validation (Auth0 RS256 via passport-jwt). The status alone can't tell us
// which, but the remedy is the same in every case — sign in again. This is
// distinct from a 403, where the user IS authenticated but lacks permission.
const NOT_AUTHENTICATED =
  "You're not signed in, or your session is no longer valid. Please sign in again.";

// Shared status-to-copy mapping for the save/delete/detach toasts:
// 401 -> session expired, 403 -> the action-specific forbidden message,
// anything else -> the action-specific generic message.
function describeStatus(res: Response, forbidden: string, generic: string) {
  if (res.status === 401) return NOT_AUTHENTICATED;
  if (res.status === 403) return forbidden;
  return generic;
}

/**
 * Pull a human-readable reason out of a failed response body. NestJS error
 * responses carry `{ message: string | string[] }`; returns null when the body
 * is empty or not parseable so callers can fall back to generic copy.
 */
async function readErrorMessage(res: Response): Promise<string | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    const body = JSON.parse(text);
    if (typeof body?.message === "string") return body.message;
    if (Array.isArray(body?.message)) return body.message.join(" ");
    return null;
  } catch {
    return null;
  }
}

/**
 * Surface a failed save (a completed request that came back with a non-2xx
 * status) to the user via a toast. Call this from the `.then` that inspects the
 * response, before parsing the body.
 */
export function toastSaveError(res: Response) {
  toastError(
    "Unable to save",
    describeStatus(
      res,
      "You don't have permission to make this change.",
      "Something went wrong saving your changes."
    )
  );
}

/**
 * Surface a transport-level failure (the request never reached the server, or
 * the connection dropped) during a save via a toast. Call this from the
 * `.catch` of a mutating fetch.
 */
export function toastNetworkError() {
  toastError("Unable to save", "Could not reach the server. Please try again.");
}

/**
 * Surface a failed delete (a completed request that came back with a non-2xx
 * status) to the user via a toast. Call this from the `.then` that inspects the
 * response.
 */
export function toastDeleteError(res: Response) {
  toastError(
    "Unable to delete",
    describeStatus(
      res,
      "You don't have permission to delete this.",
      "Something went wrong deleting this item."
    )
  );
}

/**
 * Surface a transport-level failure during a delete via a toast. Call this from
 * the `.catch` of a delete fetch.
 */
export function toastDeleteNetworkError() {
  toastError(
    "Unable to delete",
    "Could not reach the server. Please try again."
  );
}

/**
 * Surface a failed detach (a completed request that came back with a non-2xx
 * status) to the user via a toast. Call this from the `.then` that inspects the
 * response.
 */
export function toastDetachError(res: Response) {
  toastError(
    "Unable to detach",
    describeStatus(
      res,
      "You don't have permission to detach this collection.",
      "Something went wrong detaching this collection."
    )
  );
}

/**
 * Surface a transport-level failure during a detach via a toast. Call this from
 * the `.catch` of a detach fetch.
 */
export function toastDetachNetworkError() {
  toastError(
    "Unable to detach",
    "Could not reach the server. Please try again."
  );
}

/**
 * Surface a failed "Sync with BoardGameGeek" to the user, preferring the
 * server-provided reason (e.g. the game has no BoardGameGeek ID) when present.
 */
export async function toastSyncError(res: Response) {
  if (res.status === 401) {
    toastError("Unable to sync", NOT_AUTHENTICATED);
    return;
  }

  if (res.status === 403) {
    // A 403 here is either a plain role rejection (a guard returning `false`,
    // which NestJS reports as the default "Forbidden resource") or an explicit
    // ForbiddenException — e.g. OrganizationBggGuard's "BGG support is not
    // enabled for this organization." Prefer the explicit message; fall back to
    // the permission copy when the body carries only the generic default.
    const message = await readErrorMessage(res);
    toastError(
      "Unable to sync",
      message && message !== "Forbidden resource"
        ? message
        : "You don't have permission to sync this game."
    );
    return;
  }

  const message = await readErrorMessage(res);
  toastError(
    "Unable to sync",
    message ?? "Something went wrong syncing with BoardGameGeek."
  );
}

/**
 * Surface a "Sync with BoardGameGeek" that succeeded without doing anything: the
 * game, or its BoardGameGeek ID, was removed since it was opened.
 */
export function toastNothingSynced() {
  toastError(
    "Nothing synced",
    "The game wasn't updated. Check that it still exists and has a BoardGameGeek ID saved."
  );
}

/**
 * Surface a failed sync of one attendee from Tabletop.Events, preferring the
 * server's reason (e.g. a refused sign-in). A 502 is Tabletop.Events not
 * responding, which the server also explains.
 */
export async function toastSyncAttendeeError(res: Response) {
  const message =
    [400, 404, 409, 502].includes(res.status) ? await readErrorMessage(res) : null;
  toastError(
    "Unable to sync",
    message ??
      describeStatus(
        res,
        "You don't have permission to sync attendees.",
        "Something went wrong syncing this attendee."
      )
  );
}

/**
 * Surface a failed link of a user account to an attendee, preferring the
 * server's reason for client errors (e.g. "ada@example.com is already linked
 * to badge #101 at this convention.").
 */
export async function toastLinkUserError(res: Response) {
  if (res.status === 401) {
    toastError("Unable to link user", NOT_AUTHENTICATED);
    return;
  }

  if (res.status === 403) {
    toastError(
      "Unable to link user",
      "You don't have permission to change who this badge belongs to."
    );
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(
    "Unable to link user",
    message ?? "Something went wrong linking the user."
  );
}

/**
 * Surface a failed organization creation, preferring the server's reason for
 * client errors (e.g. "An organization named \"Geekway\" already exists.").
 */
export async function toastCreateOrganizationError(res: Response) {
  if (res.status === 401 || res.status === 403) {
    toastError(
      "Unable to create organization",
      describeStatus(res, "You don't have permission to create organizations.", "")
    );
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(
    "Unable to create organization",
    message ?? "Something went wrong creating the organization."
  );
}

/**
 * Surface a rejected draw, redraw or certification, preferring the server's
 * reason for client errors (e.g. "the draw for this collection is certified").
 */
export async function toastDrawError(title: string, res: Response) {
  if (res.status === 401 || res.status === 403) {
    toastError(
      title,
      describeStatus(res, "You don't have permission to do this.", "")
    );
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(title, message ?? "Something went wrong with the draw.");
}

/**
 * Surface a failed QR badge registration, preferring the server-provided reason
 * (e.g. "No attendee matches that QR Code, name, and badge combination") for
 * client errors. 5xx bodies are Nest's generic "Internal server error", so those
 * get friendlier generic copy instead.
 */
export async function toastRegistrationError(res: Response) {
  if (res.status === 401) {
    toastError("Unable to register", NOT_AUTHENTICATED);
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(
    "Unable to register",
    message ?? "Something went wrong registering your badge."
  );
}

/**
 * Surface a failed badge replacement, with the server's reason when the new
 * badge can't be used (e.g. "The replacement badge is already checked in.").
 */
export async function toastReplaceBadgeError(res: Response) {
  const message =
    res.status === 404 || res.status === 409 ? await readErrorMessage(res) : null;
  toastError(
    "Unable to replace badge",
    message ??
      describeStatus(
        res,
        "You don't have permission to replace badges.",
        "Something went wrong replacing the badge."
      )
  );
}

/**
 * Surface a failed kiosk check-in, preferring the server's reason for client
 * errors (e.g. "No attendee matches that badge number.").
 */
export async function toastCheckinError(res: Response) {
  if (res.status === 401 || res.status === 403) {
    toastError(
      "Unable to check in",
      describeStatus(res, "This account isn't a kiosk for this convention.", "")
    );
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(
    "Unable to check in",
    message ?? "Something went wrong checking you in."
  );
}

/**
 * Surface a failure to turn push notifications on or off: the server's refusal,
 * or no response when the browser or the connection failed.
 */
export function toastNotificationsError(title: string, res?: Response) {
  toastError(
    title,
    res?.status === 401
      ? NOT_AUTHENTICATED
      : "Something went wrong changing your notifications. Please try again."
  );
}

/** Surface a transport-level failure during a kiosk check-in. */
export function toastCheckinNetworkError() {
  toastError(
    "Unable to check in",
    "Could not reach the server. Please try again."
  );
}

// Friendlier copy for the reasons POST and PUT /user/:id/play/:checkOutId give.
const PLAY_SUBMIT_REASONS: Record<string, string> = {
  "already submitted": "A play has already been entered for this game.",
  "no play to edit": "No play has been entered for this game yet.",
  "play and win closed":
    "Play and Win is closed for this convention, so plays can no longer be entered or changed.",
  "not checked in": "This game hasn't been checked in yet.",
  "not a play and win game": "This game isn't part of Play and Win.",
  "too many players": "There are more players than this game allows.",
  "duplicate player": "Someone is listed more than once.",
  "player not in convention":
    "Every player must have a badge for this convention.",
  "no players": "Add at least one player.",
};

/**
 * Surface a failed play submission, or a failed edit of one already submitted,
 * translating the server's reason (e.g. "already submitted") into friendlier
 * copy for client errors.
 */
export async function toastPlaySubmitError(
  res: Response,
  { editing = false }: { editing?: boolean } = {}
) {
  const title = editing ? "Unable to save play" : "Unable to submit play";

  if (res.status === 401) {
    toastError(title, NOT_AUTHENTICATED);
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(
    title,
    (message && PLAY_SUBMIT_REASONS[message]) ??
      (editing
        ? "Something went wrong saving your play."
        : "Something went wrong submitting your play.")
  );
}

/** Surface a failed badge lookup at the Play and Win kiosk. */
export async function toastBadgeLookupError(res: Response) {
  const title = "Unable to find your games";
  if (res.status === 404) {
    toastError(title, "No attendee has that badge number.");
    return;
  }

  const message = res.status === 409 ? await readErrorMessage(res) : null;
  toastError(
    title,
    (message && PLAY_SUBMIT_REASONS[message]) ??
      describeStatus(
        res,
        "This account isn't a kiosk for this convention.",
        "Something went wrong. Please try again."
      )
  );
}

/** Surface a transport-level failure during a badge lookup. */
export function toastBadgeLookupNetworkError() {
  toastError(
    "Unable to find your games",
    "Could not reach the server. Please try again."
  );
}

// Friendlier copy for the reasons the /librarian routes give.
const LIBRARIAN_REASONS: Record<string, string> = {
  "copy not found": "No copy at this convention has that ID.",
  "attendee not found": "No attendee has that badge number.",
  "badge reported lost": "That badge has been reported lost.",
  "already checked out": "This copy is already checked out.",
  "already checked in": "This copy is already checked in.",
};

/**
 * Surface a failed request at the library desk, translating the server's reason
 * into friendlier copy for client errors. Others are shown as they are (e.g.
 * which game an attendee already has out).
 */
export async function toastLibrarianError(title: string, res: Response) {
  if (res.status === 401 || res.status === 403) {
    toastError(
      title,
      describeStatus(res, "You need to be a librarian for this convention.", "")
    );
    return;
  }

  const message = res.status < 500 ? await readErrorMessage(res) : null;
  toastError(
    title,
    message
      ? LIBRARIAN_REASONS[message] ?? message[0].toUpperCase() + message.slice(1)
      : "Something went wrong. Please try again."
  );
}

/** Surface a transport-level failure at the library desk. */
export function toastLibrarianNetworkError(title: string) {
  toastError(title, "Could not reach the server. Please try again.");
}
