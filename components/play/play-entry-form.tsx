"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Button, Input, Label, Spinner, TextField } from "@heroui/react";
import {
  FaArrowLeft,
  FaPlus,
  FaRegStar,
  FaStar,
  FaTrashCan,
} from "react-icons/fa6";
import { detailsClass, labelClass, valueClass } from "@/components/checkout/checkout-details";
import GameCover from "@/components/game/game-cover";
import { SimpleCheckbox } from "@/components/ui/simple-checkbox";
import { formatDateTime } from "@/utilities/formatTime";
import { useAuth } from "@/utilities/swr/useAuth";
import { useAuthRequest } from "@/utilities/swr/useAuthRequest";
import {
  clearPlayDraft,
  EnteredPlayer,
  loadPlayDraft,
  savePlayDraft,
} from "@/utilities/playDraft";
import {
  toastNetworkError,
  toastPlaySubmitError,
} from "@/utilities/toastFetchError";
import {
  PlayEntryCheckOut,
  PlayerSearchAttendee,
  PlayerSearchResult,
} from "@/types/models";

// Mirrors the backend's rules: a play may list the game's max players plus one
// (4 + 1 when the game has no max recorded), and a name search needs at least
// 3 characters (a badge number can be shorter).
const DEFAULT_MAX_PLAYERS = 4;
const MIN_NAME_SEARCH = 3;
const SEARCH_DEBOUNCE_MS = 300;
// How often to look for the check-in while the game is still out.
const CHECK_IN_POLL_MS = 30_000;

// A player's name with their badge number, which tells apart people who share
// a name: "Ada (#7)".
const nameWithBadge = (p: { badgeName: string; badgeNumber: string }) =>
  `${p.badgeName} (#${p.badgeNumber})`;

// The badge number, shown after a name.
function BadgeNumber({ value }: { value: string }) {
  return <span className="font-normal text-sm text-gwlightblue">#{value}</span>;
}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`Request failed (HTTP ${status})`);
  }
}

type Request = ReturnType<typeof useAuthRequest>["request"];

async function fetchJson<T>(request: Request, url: string): Promise<T> {
  const res = await request("GET", url);
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

async function fetchPlayEntry(
  request: Request,
  url: string
): Promise<PlayEntryCheckOut | null> {
  try {
    return await fetchJson<PlayEntryCheckOut>(request, url);
  } catch (e) {
    // Someone else's checkout reads as missing, the same as a bad id.
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  }
}

/**
 * Set when the form is part of the Play and Win kiosk, where the signed-in user is
 * the kiosk and the checkout is on the badge an attendee entered. A play can
 * only be entered there, not edited, and no draft is kept on the shared device.
 */
export interface PlayEntryKiosk {
  conventionId: number;
  /** Whether the badge has another game to enter a play for. */
  hasMore: boolean;
  onEntered: () => void;
  /** Go back to the badge's games. */
  onBack: () => void;
  /** Get ready for the next person. */
  onDone: () => void;
}

// A submitted checkout with players has a play to edit. (One with none was
// made outside Play and Win: those are created submitted.)
const isEntered = (checkOut: PlayEntryCheckOut) =>
  checkOut.submitted && checkOut.players.length > 0;

// Why no play can be entered or edited for this checkout, or null if one can.
// Play and Win comes first: checkouts outside it are created already submitted,
// with no players, and stay that way if their collection joins Play and Win.
// Then whether staff have closed Play and Win at the convention. A game that's
// still out isn't blocked: the form can be started, just not submitted.
function blockedReason(checkOut: PlayEntryCheckOut, name: string) {
  if (
    !checkOut.copy?.collection.allowWinning ||
    (checkOut.submitted && !isEntered(checkOut))
  ) {
    return `${name} isn't part of Play and Win, so there's no play to enter for it.`;
  }
  // A backend that predates the flag leaves it out, which reads as open.
  if (checkOut.attendee.convention.playAndWinOpen === false) {
    return `Play and Win is closed for ${checkOut.attendee.convention.name}, so plays can no longer be entered or changed.`;
  }
  return null;
}

/**
 * Enter a Play and Win play for one of the signed-in user's own checkouts:
 * choose who played, whether each wants to be entered to win, and optional
 * ratings, then review and submit. Once entered, the same form edits it,
 * starting from what was entered. A play can be started while the game is still
 * out, but only submitted once it's checked in. playId is the checkout's id.
 */
export default function PlayEntryForm({
  playId,
  kiosk,
}: {
  playId: number;
  kiosk?: PlayEntryKiosk;
}) {
  const session = useAuth();
  const { request, token } = useAuthRequest();
  const validId = Number.isInteger(playId) && playId > 0;
  // "me" is the signed-in user, found by their Auth0 sub: the session's
  // email can differ from the one the backend has on file.
  const playUrl = kiosk
    ? `/playAndWin/con/${kiosk.conventionId}/play/${playId}`
    : `/user/me/play/${playId}`;

  const {
    data: checkOut,
    error,
    mutate,
  } = useSWR(
    validId && token ? [playUrl, token] : null,
    ([url]: [string, string]) => fetchPlayEntry(request, url),
    // Don't swap the checkout out from under someone mid-entry.
    // While the game is out, though, poll so submitting unlocks once it's
    // checked in; what's been filled in is kept.
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      // A new access token changes the key; keep the form on screen meanwhile.
      keepPreviousData: true,
      refreshInterval: (latest) =>
        latest?.checkIn === null ? CHECK_IN_POLL_MS : 0,
    }
  );
  // Set once the play is saved: whether that was an edit, kept so the page
  // keeps saying what was done after the checkout reloads as entered.
  const [savedEdit, setSavedEdit] = useState<boolean | null>(null);

  if (session.status === "unauthenticated") {
    return <p>Sign in to enter your plays.</p>;
  }

  if (!validId || checkOut === null) {
    return (
      <Shell kiosk={kiosk}>
        <Notice>
          We couldn&apos;t find that checkout on any of your badges.
        </Notice>
      </Shell>
    );
  }

  // A failed reload keeps the form, and what's been filled in, on screen.
  if (error && !checkOut) {
    return (
      <Shell kiosk={kiosk}>
        <Notice>
          Something went wrong loading this play. Please try again.
        </Notice>
      </Shell>
    );
  }

  if (!checkOut || !token) {
    return (
      <div className="flex justify-center w-full pt-10">
        <Spinner aria-label="Loading..." />
      </div>
    );
  }

  const name = checkOut.copy?.game.name || "[unknown game]";
  const reason =
    blockedReason(checkOut, name) ??
    (kiosk && checkOut.submitted
      ? `A play of ${name} has already been entered.`
      : null);
  const isEditing = savedEdit ?? (!kiosk && isEntered(checkOut));

  return (
    <Shell title={isEditing ? "Edit Your Play" : "Enter a Play"} kiosk={kiosk}>
      <CheckOutSummary checkOut={checkOut} name={name} />
      {savedEdit !== null ? (
        <section
          aria-labelledby="done-heading"
          className="flex flex-col gap-3 max-w-2xl border-2 border-gwgreen bg-gwdarkblue p-5"
        >
          <h2 id="done-heading">{isEditing ? "Play updated!" : "Play entered!"}</h2>
          <p>
            {isEditing ? (
              <>
                Your changes to your play of <em>{name}</em> were saved.
              </>
            ) : (
              <>
                Your play of <em>{name}</em> was entered successfully.
              </>
            )}
          </p>
          <p>Get out there, play games, and have fun!</p>
          {kiosk ? (
            <div className="flex gap-3">
              <Button variant="primary" onPress={kiosk.onDone}>
                I&apos;m Done
              </Button>
              {kiosk.hasMore ? (
                <Button variant="secondary" onPress={kiosk.onBack}>
                  Enter Another Play
                </Button>
              ) : null}
            </div>
          ) : (
            <Link
              href="/dashboard/plays"
              className="w-fit font-bold text-gwlightblue hover:underline"
            >
              Back to Your Plays
            </Link>
          )}
        </section>
      ) : reason ? (
        <Notice>{reason}</Notice>
      ) : (
        <PlayEntrySteps
          // Remount when the checkout switches between entering and editing
          // (a conflict reload), so the players start over from what's saved.
          key={isEditing ? "edit" : "enter"}
          checkOut={checkOut}
          isEditing={isEditing}
          keepsDraft={!kiosk}
          playUrl={playUrl}
          onSubmitted={() => {
            setSavedEdit(isEditing);
            kiosk?.onEntered();
            // So coming back to edit starts from what was just saved.
            mutate();
          }}
          // The checkout changed elsewhere (e.g. entered on another device):
          // reload it so the page explains why it can't take a play now.
          onConflict={() => mutate()}
        />
      )}
    </Shell>
  );
}

function Shell({
  title = "Enter a Play",
  kiosk,
  children,
}: {
  title?: string;
  kiosk?: PlayEntryKiosk;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-10 pb-10">
      {kiosk ? (
        <button
          type="button"
          onClick={kiosk.onBack}
          className="flex w-fit cursor-pointer items-center gap-2 text-gwlightblue hover:underline"
        >
          <FaArrowLeft aria-hidden="true" /> Your Games
        </button>
      ) : (
        <Link
          href="/dashboard/plays"
          className="flex w-fit items-center gap-2 text-gwlightblue hover:underline"
        >
          <FaArrowLeft aria-hidden="true" /> Your Plays
        </Link>
      )}
      <h1>{title}</h1>
      {children}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="max-w-2xl border-2 border-gwblue bg-gwdarkblue p-5"
    >
      {children}
    </p>
  );
}

function CheckOutSummary({
  checkOut,
  name,
}: {
  checkOut: PlayEntryCheckOut;
  name: string;
}) {
  return (
    <article
      aria-label={"Checkout of " + name}
      className="flex items-center border-2 border-gwblue w-full sm:w-110 min-h-46 bg-gwdarkblue"
    >
      <div className="flex-col p-3 w-40">
        <GameCover game={checkOut.copy?.game ?? null} />
      </div>
      <div className="@container flex-col pr-3 py-3 w-full">
        <span className="font-bold">{name}</span>
        <div className="text-sm text-gwlightblue">
          {checkOut.attendee.convention.name}
        </div>

        <dl className={detailsClass}>
          <dt className={labelClass}>Checked out</dt>
          <dd className={valueClass}>
            <time dateTime={checkOut.checkOut}>
              {formatDateTime(checkOut.checkOut)}
            </time>
          </dd>
          {checkOut.checkIn !== null ? (
            <>
              <dt className={labelClass}>Checked in</dt>
              <dd className={valueClass}>
                <time dateTime={checkOut.checkIn}>
                  {formatDateTime(checkOut.checkIn)}
                </time>
              </dd>
            </>
          ) : null}
        </dl>
      </div>
    </article>
  );
}

function PlayEntrySteps({
  checkOut,
  isEditing,
  keepsDraft,
  playUrl,
  onSubmitted,
  onConflict,
}: {
  checkOut: PlayEntryCheckOut;
  isEditing: boolean;
  /** Whether to remember a new play in this browser until it's submitted. */
  keepsDraft: boolean;
  playUrl: string;
  onSubmitted: () => void;
  onConflict: () => void;
}) {
  const { request } = useAuthRequest();
  const me = checkOut.attendee;
  const name = checkOut.copy?.game.name || "[unknown game]";
  // The backend refuses submissions until check-in.
  const isCheckedIn = checkOut.checkIn !== null;
  const maxPlayers =
    (checkOut.copy?.game.maxPlayers ?? DEFAULT_MAX_PLAYERS) + 1;

  const [step, setStep] = useState<"enter" | "review">("enter");
  // An edit starts from what was entered. A new play picks up the draft left in
  // this browser, or starts with the user at the table, since they borrowed the
  // game.
  const [players, setPlayers] = useState<EnteredPlayer[]>(() =>
    isEditing
      ? checkOut.players.map((p) => ({
          attendeeId: p.attendeeId,
          badgeName: p.attendee.badgeName,
          badgeNumber: p.attendee.badgeNumber,
          rating: p.rating,
          wantToWin: p.wantToWin,
        }))
      : ((keepsDraft ? loadPlayDraft(checkOut.id) : null)?.slice(0, maxPlayers) ?? [
          {
            attendeeId: me.id,
            badgeName: me.badgeName,
            badgeNumber: me.badgeNumber,
            rating: null,
            wantToWin: true,
          },
        ])
  );
  const [isSubmitting, setSubmitting] = useState(false);

  // Keep a new play's progress until it's submitted. One that's already entered
  // (perhaps on another device) has no more use for a draft.
  useEffect(() => {
    if (isEditing) clearPlayDraft(checkOut.id);
    else if (keepsDraft) savePlayDraft(checkOut.id, players);
  }, [checkOut.id, isEditing, keepsDraft, players]);

  const updatePlayer = (attendeeId: number, change: Partial<EnteredPlayer>) =>
    setPlayers((ps) =>
      ps.map((p) => (p.attendeeId === attendeeId ? { ...p, ...change } : p))
    );

  const removePlayer = (attendeeId: number) =>
    setPlayers((ps) => ps.filter((p) => p.attendeeId !== attendeeId));

  const addPlayer = (a: PlayerSearchAttendee) =>
    setPlayers((ps) =>
      ps.length >= maxPlayers || ps.some((p) => p.attendeeId === a.id)
        ? ps
        : [
            ...ps,
            {
              attendeeId: a.id,
              badgeName: a.badgeName,
              badgeNumber: a.badgeNumber,
              rating: null,
              wantToWin: true,
            },
          ]
    );

  const playerLabel = (p: EnteredPlayer) =>
    p.badgeName + (p.attendeeId === me.id ? " (you)" : "");

  const submit = () => {
    setSubmitting(true);

    request(
      // Entering creates the play; editing replaces its players.
      isEditing ? "PUT" : "POST",
      playUrl,
      {
        players: players.map(({ attendeeId, rating, wantToWin }) => ({
          attendeeId,
          rating,
          wantToWin,
        })),
      }
    )
      .then(async (res) => {
        if (!res.ok) {
          setSubmitting(false);
          await toastPlaySubmitError(res, { editing: isEditing });
          if (res.status === 409) onConflict();
          return;
        }
        clearPlayDraft(checkOut.id);
        onSubmitted();
      })
      .catch(() => {
        toastNetworkError();
        setSubmitting(false);
      });
  };

  if (step === "review") {
    return (
      <section
        aria-labelledby="review-heading"
        className="flex flex-col gap-5 max-w-3xl"
      >
        <div>
          <h2 id="review-heading">Review Your Play</h2>
          <p className="text-sm text-gwlightblue">
            Make a mistake? Go back to fix it. If it&apos;s all good,{" "}
            {isEditing ? "save your changes!" : "submit your play!"}
          </p>
        </div>

        <ul aria-label="Players" className="flex flex-col gap-3">
          {players.map((p) => (
            <li
              key={p.attendeeId}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 border-2 border-gwblue bg-gwdarkblue p-3"
            >
              <span className="font-bold flex-1 min-w-40">
                {playerLabel(p)} <BadgeNumber value={p.badgeNumber} />
              </span>
              {/* Grouped so the two chips wrap onto a second line together. */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span
                  className={
                    "rounded-full border-2 px-3 py-1 text-sm " +
                    (p.wantToWin ? "border-gwgreen" : "border-gwlightblue")
                  }
                >
                  {p.wantToWin ? "Entered to win" : "Not entered to win"}
                </span>
                <span className="rounded-full border-2 border-gwblue px-3 py-1 text-sm">
                  Rating: {p.rating ? `${p.rating}★` : "none"}
                </span>
              </div>
            </li>
          ))}
        </ul>

        {!isCheckedIn ? (
          <p id="check-in-required" role="status" className="text-gwlightblue">
            You must check in <em>{name}</em> before submitting your play.
          </p>
        ) : null}

        <div className="flex gap-3">
          <Button
            variant="secondary"
            isDisabled={isSubmitting}
            onPress={() => setStep("enter")}
          >
            Fix Something
          </Button>
          <Button
            variant="primary"
            isDisabled={isSubmitting || players.length === 0 || !isCheckedIn}
            aria-describedby={isCheckedIn ? undefined : "check-in-required"}
            onPress={submit}
          >
            {isEditing
              ? isSubmitting
                ? "Saving..."
                : "Save Changes"
              : isSubmitting
                ? "Submitting..."
                : "Submit Play"}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="players-heading"
      className="flex flex-col gap-5 max-w-3xl"
    >
      <div>
        <h2 id="players-heading">Who Played?</h2>
        <p className="text-sm text-gwlightblue">
          {players.length} of {maxPlayers} players. Check &quot;Want to
          Win&quot; for everyone who&apos;d like a chance to win a copy.
          Ratings are optional.
        </p>
      </div>

      {players.length > 0 ? (
        <ul aria-label="Players" className="flex flex-col gap-3">
          {players.map((p) => (
            <li
              key={p.attendeeId}
              className="@container flex flex-wrap items-center gap-x-5 gap-y-3 border-2 border-gwblue bg-gwdarkblue p-3"
            >
              <span className="font-bold flex-1 min-w-40">
                {playerLabel(p)} <BadgeNumber value={p.badgeNumber} />
              </span>
              {/* When the row is too narrow for one line, the checkbox and
                  stars share a second line and the trash button stays beside
                  the name. This keys on the row's own width (a container
                  query), not the screen's, because the sidebar's width varies. */}
              <div className="order-last flex w-full flex-wrap items-center gap-x-5 gap-y-2 @lg:order-none @lg:w-auto">
                <SimpleCheckbox
                  id={`want-to-win-${p.attendeeId}`}
                  label="Want to Win"
                  isSelected={p.wantToWin}
                  onChange={(wantToWin) =>
                    updatePlayer(p.attendeeId, { wantToWin })
                  }
                />
                <StarRating
                  playerName={nameWithBadge(p)}
                  value={p.rating}
                  onChange={(rating) => updatePlayer(p.attendeeId, { rating })}
                />
              </div>
              <Button
                isIconOnly
                variant="ghost"
                aria-label={`Remove ${nameWithBadge(p)}`}
                onPress={() => removePlayer(p.attendeeId)}
              >
                <FaTrashCan className="text-gwlightred" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>I&apos;m sure someone played the game! Add a player below.</p>
      )}

      {players.length < maxPlayers ? (
        <>
          <PreviousPlayers
            url={playUrl + "/previous-players"}
            excludeIds={players.map((p) => p.attendeeId)}
            onAdd={addPlayer}
          />
          <PlayerSearch
            searchUrl={playUrl + "/attendees"}
            excludeIds={players.map((p) => p.attendeeId)}
            onAdd={addPlayer}
          />
        </>
      ) : (
        <p className="text-gwlightblue">
          That&apos;s the most players this game allows.
        </p>
      )}

      <div className="flex gap-3">
        <Button
          variant="primary"
          isDisabled={players.length === 0}
          onPress={() => setStep("review")}
        >
          Review
        </Button>
      </div>
    </section>
  );
}

// 1-5 stars; choosing the current rating again clears it.
function StarRating({
  playerName,
  value,
  onChange,
}: {
  playerName: string;
  value: number | null;
  onChange: (rating: number | null) => void;
}) {
  return (
    <div
      role="group"
      aria-label={`Rating for ${playerName} (optional)`}
      className="flex items-center gap-1"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n === 1 ? "" : "s"}`}
          aria-pressed={value === n}
          title={value === n ? "Clear rating" : undefined}
          onClick={() => onChange(value === n ? null : n)}
          className="rounded text-xl text-yellow-400 hover:scale-110 focus-visible:outline-2 focus-visible:outline-gwlightblue"
        >
          {value !== null && n <= value ? (
            <FaStar aria-hidden="true" />
          ) : (
            <FaRegStar aria-hidden="true" />
          )}
        </button>
      ))}
    </div>
  );
}

// People the user has played with before at this convention, most plays
// together first, as bubbles that add them with one tap. A shortcut beside the
// search: while loading, on an error, or with no one left to offer, it shows
// nothing.
function PreviousPlayers({
  url,
  excludeIds,
  onAdd,
}: {
  url: string;
  excludeIds: number[];
  onAdd: (attendee: PlayerSearchAttendee) => void;
}) {
  const { request, token } = useAuthRequest();
  const { data } = useSWR(
    [url, token],
    ([url]) => fetchJson<PlayerSearchAttendee[]>(request, url),
    { revalidateOnFocus: false }
  );

  const people = data?.filter((a) => !excludeIds.includes(a.id)) ?? [];
  if (people.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <span id="previous-players-label" className="text-sm">
        Played with before
      </span>
      <ul
        aria-labelledby="previous-players-label"
        className="flex flex-wrap gap-2"
      >
        {people.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              aria-label={`Add ${nameWithBadge(a)}`}
              onClick={() => onAdd(a)}
              className="flex items-center gap-1.5 rounded-full border-2 border-gwgreen px-3 py-1 text-sm hover:bg-gwgreen/20 focus-visible:outline-2 focus-visible:outline-gwlightblue"
            >
              <FaPlus aria-hidden="true" className="text-xs" /> {a.badgeName}
              <span className="opacity-80">#{a.badgeNumber}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlayerSearch({
  searchUrl,
  excludeIds,
  onAdd,
}: {
  searchUrl: string;
  excludeIds: number[];
  onAdd: (attendee: PlayerSearchAttendee) => void;
}) {
  const { request, token } = useAuthRequest();
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  // Short name fragments are refused by the backend, so don't ask; a badge
  // number of any length is fine.
  const searchable = query.length >= MIN_NAME_SEARCH || /^\d+$/.test(query);
  const { data, error, isLoading } = useSWR(
    searchable
      ? [searchUrl + "?search=" + encodeURIComponent(query), token]
      : null,
    ([url]: [string, string | undefined]) =>
      fetchJson<PlayerSearchResult>(request, url),
    { revalidateOnFocus: false }
  );

  const results =
    data?.attendees.filter((a) => !excludeIds.includes(a.id)) ?? [];
  const isTyping = text.trim() !== query;

  let message: string | null = null;
  if (text.trim() && !isTyping && !searchable) {
    message = "Type at least 3 letters of a name, or a full badge number.";
  } else if (searchable && !isTyping && !isLoading) {
    if (error) {
      message = "Something went wrong searching. Please try again.";
    } else if (data?.tooBroad) {
      message =
        "Too many matches. Type more of the name, or their full badge number.";
    } else if (data && data.attendees.length === 0) {
      message = "No one found. Search by badge number or name.";
    } else if (data && results.length === 0) {
      message = "Everyone who matches is already listed.";
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <TextField
        name="player-search"
        value={text}
        onChange={setText}
        className="max-w-md"
      >
        <Label>Add a player</Label>
        <Input
          className="bg-gwdarkgreen"
          placeholder="Badge # or name"
          autoComplete="off"
        />
      </TextField>

      {searchable && isLoading ? <Spinner aria-label="Searching..." /> : null}
      {message ? (
        <p role="status" className="text-sm text-gwlightblue">
          {message}
        </p>
      ) : null}

      {results.length > 0 && !isTyping ? (
        <ul aria-label="Search results" className="flex flex-wrap gap-2">
          {results.map((a) => (
            <li key={a.id}>
              <Button
                variant="secondary"
                aria-label={`Add ${nameWithBadge(a)}`}
                onPress={() => {
                  onAdd(a);
                  setText("");
                  setQuery("");
                }}
              >
                <FaPlus aria-hidden="true" /> {a.badgeName}{" "}
                <span className="text-sm opacity-80">#{a.badgeNumber}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
