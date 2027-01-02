"use client";
import React, { useEffect, useState } from "react";
import { Button, Modal, Spinner } from "@heroui/react";
import { SimpleCheckbox } from "@/components/ui/simple-checkbox";
import { SimpleTextField } from "@/components/ui/simple-field";
import { SimpleSelect, SimpleSelectItem } from "@/components/ui/simple-select";
import { useAuth } from "@/utilities/swr/useAuth";
import { useDisclosure } from "@/utilities/useDisclosure";
import frontendFetch from "@/utilities/frontendFetch";
import { downloadWinnersCsv, printWinnerLabels } from "@/utilities/drawExports";
import { DRAW_TYPE_NAMES } from "@/utilities/constants";
import { toastDrawError, toastNetworkError } from "@/utilities/toastFetchError";
import { Collection, Draw, DrawSummary, DrawType } from "@/types/models";

// Wait for a pause in typing a limit before recounting plays.
const LIMIT_DEBOUNCE_MS = 300;

// A limit as typed, in minutes: undefined when blank (no limit), NaN when it
// isn't a plain non-negative number.
function parseLimit(text: string): number | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : NaN;
}

// Who or what was entered in a draw.
function describeEntries(draw: Draw) {
  const { minDuration: min, maxDuration: max } = draw;
  if (draw.type === "DOOR_PRIZES") {
    const who = draw.geekGuidesOnly ? "Only checked-in geek guides"
      : "All checked-in attendees";
    return draw.onePerConvention
      ? `${who} were entered, except those who had already won another door prize at this convention.`
      : `${who} were entered.`;
  }
  if (min !== null && max !== null) {
    return `Only plays of ${min} to ${max} minutes counted.`;
  }
  if (min !== null) return `Only plays of at least ${min} minutes counted.`;
  if (max !== null) return `Only plays of at most ${max} minutes counted.`;
  return "Plays of any length counted.";
}

interface DrawModalProps {
  collection: Collection;
  /** The conventions using the collection where the viewer may run a draw. */
  conventionIds: number[];
  /** Certifying takes an organization admin; convention admins can only draw. */
  canCertify: boolean;
  disclosure: ReturnType<typeof useDisclosure>;
}

/**
 * Runs a collection's prize draw. Winners are provisional, and can be
 * redrawn, until the draw is certified; after that they can only be viewed.
 */
export default function DrawModal(props: DrawModalProps) {
  const { collection, conventionIds, canCertify, disclosure } = props;
  const { onClose } = disclosure;

  // Most collections are used at one convention; ask only when there are more.
  const [conventionId, setConventionId] = useState<number | null>(
    conventionIds.length === 1 ? conventionIds[0] : null
  );
  const [conventionNames, setConventionNames] = useState<
    Record<number, string>
  >({});
  const [summary, setSummary] = useState<DrawSummary | null>(null);
  const [draws, setDraws] = useState<Draw[]>([]);
  const [isLoading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [reason, setReason] = useState("");
  const [chosenType, setType] = useState<DrawType>("PLAY_AND_WIN");
  // A collection with a prize type can only be drawn as that.
  const type = collection.prizeType ?? chosenType;
  const [geekGuidesOnly, setGeekGuidesOnly] = useState(false);
  const [onePerConvention, setOnePerConvention] = useState(false);
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");
  const [trigger, setTrigger] = useState(0);

  const token = useAuth()?.data?.token;

  // The parent refetches its collection regularly, handing down a new array
  // each time; key on the ids so that doesn't refetch the names.
  const conventionKey = conventionIds.join(",");
  useEffect(() => {
    const ids = conventionKey.split(",").filter(Boolean);
    if (!token || ids.length < 2) return;

    for (const id of ids) {
      frontendFetch("GET", `/con/${id}`, null, token)
        .then((res) => (res.ok ? res.json() : null))
        .then((con) => {
          if (con) setConventionNames((names) => ({ ...names, [id]: con.name }));
        })
        .catch(() => {});
    }
  }, [conventionKey, token]);

  const minDuration = parseLimit(minText);
  const maxDuration = parseLimit(maxText);
  const isDoorPrizes = type === "DOOR_PRIZES";
  const limitError = isDoorPrizes
    ? null
    : Number.isNaN(minDuration) || Number.isNaN(maxDuration)
      ? "Play lengths must be a number of minutes."
      : minDuration !== undefined &&
          maxDuration !== undefined &&
          minDuration > maxDuration
        ? "The shortest play can't be longer than the longest."
        : null;
  // Only the options for the chosen type; the server rejects the others.
  const options = isDoorPrizes
    ? { type, geekGuidesOnly, onePerConvention }
    : {
        type,
        ...(minDuration !== undefined ? { minDuration } : {}),
        ...(maxDuration !== undefined ? { maxDuration } : {}),
      };
  const chosenQuery = new URLSearchParams(
    Object.entries(options).map(([name, value]) => [name, String(value)])
  ).toString();
  // The options the loaded summary was requested with, as a query string.
  const [optionQuery, setOptionQuery] = useState(chosenQuery);

  useEffect(() => {
    if (limitError) return;
    const timer = setTimeout(
      () => setOptionQuery(chosenQuery),
      LIMIT_DEBOUNCE_MS
    );
    return () => clearTimeout(timer);
  }, [limitError, chosenQuery]);

  const url = `/draw/con/${conventionId}/collection/${collection.id}`;

  useEffect(() => {
    if (!token || conventionId === null) return;

    let ignore = false;
    setLoading(true);
    setLoadFailed(false);

    const get = async (path: string) => {
      const res = await frontendFetch("GET", path, null, token);
      if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
      return res.json();
    };
    Promise.all([get(url), get(`${url}/summary?${optionQuery}`)])
      .then(([newDraws, newSummary]) => {
        if (ignore) return;
        setDraws(newDraws);
        setSummary(newSummary);
        setLoading(false);
      })
      .catch(() => {
        if (ignore) return;
        setLoadFailed(true);
        setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [token, conventionId, url, optionQuery, trigger]);

  // Then reload either way: a rejection usually means someone else has drawn,
  // redrawn or certified since this was loaded.
  const post = async (path: string, body: unknown, errorTitle: string) => {
    setSaving(true);
    try {
      const res = await frontendFetch("POST", url + path, body, token);
      if (res.ok) {
        setReason("");
      } else {
        await toastDrawError(errorTitle, res);
      }
      setTrigger((t) => t + 1);
    } catch {
      toastNetworkError();
    } finally {
      setSaving(false);
    }
  };

  const current = draws.find((draw) => !draw.voidedAt);
  const voided = draws.filter((draw) => draw.voidedAt);
  const certified = Boolean(current?.certifiedAt);
  // Stays true while reloading, so the fields being typed in aren't removed.
  const isReady = conventionId !== null && summary !== null;

  // Start a redraw from the options of the draw it replaces, so they aren't
  // changed by accident.
  const currentId = current?.id;
  const currentType = current?.type;
  const currentGeekGuidesOnly = current?.geekGuidesOnly ?? false;
  const currentOnePerConvention = current?.onePerConvention ?? false;
  const currentMin = current?.minDuration ?? null;
  const currentMax = current?.maxDuration ?? null;
  useEffect(() => {
    if (currentId === undefined || currentType === undefined) return;
    setType(currentType);
    setGeekGuidesOnly(currentGeekGuidesOnly);
    setOnePerConvention(currentOnePerConvention);
    setMinText(currentMin !== null ? String(currentMin) : "");
    setMaxText(currentMax !== null ? String(currentMax) : "");
  }, [
    currentId,
    currentType,
    currentGeekGuidesOnly,
    currentOnePerConvention,
    currentMin,
    currentMax,
  ]);

  // Why the server would refuse to draw, or certify a draw, of a type. Door
  // prizes don't depend on plays, so they needn't wait for entries to close.
  const blockedFor = (drawType: DrawType) =>
    collection.archived
      ? "This collection is archived, so it can't be drawn."
      : collection.prizeType && drawType !== collection.prizeType
        ? `This collection is for ${DRAW_TYPE_NAMES[collection.prizeType]}, so this ${DRAW_TYPE_NAMES[drawType]} draw can't be certified. Redraw it instead.`
        : drawType === "PLAY_AND_WIN" && summary?.playAndWinOpen
          ? "Play and Win entries are still open. Close them on the convention before drawing or certifying Play and Win."
          : null;
  const uncertified = summary?.uncertifiedDoorPrizes ?? [];
  // Only drawing waits for the others; certifying must stay possible.
  const blocked =
    blockedFor(type) ??
    (isDoorPrizes && onePerConvention && uncertified.length > 0
      ? `Certify the door prizes for ${uncertified.join(", ")} before drawing with this limit.`
      : null);
  const canAct =
    isReady && !isLoading && !loadFailed && !certified && !isSaving;
  // Draw only with the options whose counts are showing.
  const canDraw =
    canAct && !blocked && !limitError && chosenQuery === optionQuery;
  const canCertifyNow =
    canAct && current !== undefined && !blockedFor(current.type);
  // The prize type was changed after an uncertified draw of the other type.
  const wrongType =
    current &&
    !certified &&
    !collection.archived &&
    collection.prizeType &&
    current.type !== collection.prizeType
      ? blockedFor(current.type)
      : null;
  // Until a draw is certified its copies still count as available.
  const unawarded = summary
    ? summary.copies - (current && !certified ? current.wins.length : 0)
    : 0;
  const shortGames = summary?.games.filter((game) => game.tooFewPlayers) ?? [];

  const onCertify = (draw: Draw) => {
    if (
      confirm(
        "Certify this draw? The winners become final and this collection can never be drawn again."
      )
    ) {
      post("/certify", { drawId: draw.id }, "Unable to certify");
    }
  };

  if (!disclosure.isOpen) return null;

  return (
    <Modal state={disclosure}>
      {/* hidden trigger so HeroUI DialogTrigger has a pressable child; see game-modal.tsx */}
      <Modal.Trigger tabIndex={-1} />
      <Modal.Backdrop>
        <Modal.Container scroll="outside">
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Draw Prizes - {collection.name}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {conventionIds.length === 0 ? (
                <p>
                  Attach this collection to a convention before drawing it.
                </p>
              ) : null}

              {conventionIds.length > 1 ? (
                <SimpleSelect
                  label="Convention"
                  placeholder="Select a convention"
                  selectedKey={
                    conventionId !== null ? String(conventionId) : null
                  }
                  onSelectionChange={(key) => {
                    setSummary(null);
                    setDraws([]);
                    setReason("");
                    setMinText("");
                    setMaxText("");
                    setConventionId(key != null ? Number(key) : null);
                  }}
                  isDisabled={isSaving}
                  className="mb-4"
                >
                  {conventionIds.map((id) => (
                    <SimpleSelectItem
                      key={id}
                      id={String(id)}
                      textValue={conventionNames[id] ?? `Convention #${id}`}
                    />
                  ))}
                </SimpleSelect>
              ) : null}

              {isLoading ? <Spinner aria-label="Loading draw" /> : null}
              {loadFailed ? (
                <p role="alert">Could not load this collection&apos;s draws.</p>
              ) : null}

              {isReady ? (
                <div className="flex flex-col gap-3">
                  {current ? (
                    <>
                      <p className="font-bold">
                        {certified
                          ? "Certified: these winners are final."
                          : "Provisional: these winners aren't final until the draw is certified."}
                      </p>
                      <p>
                        {DRAW_TYPE_NAMES[current.type]}, drawn{" "}
                        {new Date(current.drawnAt).toLocaleString()} by{" "}
                        {current.drawnBy.name ?? `user #${current.drawnBy.id}`}.
                      </p>
                      <p>{describeEntries(current)}</p>
                      <p>
                        {current.wins.length} won, {unawarded} without a winner.
                      </p>
                      {current.wins.length > 0 ? (
                        <div>
                          <div className="flex flex-wrap gap-3">
                            <Button
                              variant="secondary"
                              onPress={() =>
                                downloadWinnersCsv(
                                  current.wins,
                                  `${collection.name} winners${certified ? "" : " (provisional)"}.csv`
                                )
                              }
                            >
                              Download CSV
                            </Button>
                            <Button
                              variant="secondary"
                              onPress={() => printWinnerLabels(current.wins)}
                            >
                              Print Labels
                            </Button>
                          </div>
                          <p className="mt-2 text-sm">
                            Labels fit Avery 6460 sheets. Print them at 100%
                            scale.
                          </p>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <p>
                        {isDoorPrizes
                          ? `${summary.copies} copies and ${summary.eligiblePlayers} eligible checked-in badges.`
                          : `${summary.copies} copies, ${summary.plays} plays and ${summary.eligiblePlayers} eligible players.`}
                      </p>
                      {isDoorPrizes &&
                      summary.eligiblePlayers < summary.copies ? (
                        <p>
                          There are fewer eligible checked-in badges than copies, so
                          some
                          copies won&apos;t have a winner.
                        </p>
                      ) : null}
                      {shortGames.length > 0 ? (
                        <div>
                          <p>These games have fewer eligible players than copies:</p>
                          <ul className="list-disc pl-5">
                            {shortGames.map((game) => (
                              <li key={game.gameId}>
                                {game.name}: {game.copies} copies,{" "}
                                {game.eligiblePlayers} players
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </>
                  )}

                  {voided.length > 0 ? (
                    <div>
                      <p>Replaced draws:</p>
                      <ul className="list-disc pl-5">
                        {voided.map((draw) => (
                          <li key={draw.id}>
                            {new Date(draw.drawnAt).toLocaleString()} by{" "}
                            {draw.drawnBy.name ?? `user #${draw.drawnBy.id}`}:{" "}
                            {draw.voidReason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {!certified && !collection.archived ? (
                    <div className="flex gap-3">
                      <SimpleSelect
                        label="Drawing type"
                        selectedKey={type}
                        onSelectionChange={(key) => {
                          if (key != null) setType(key as DrawType);
                        }}
                        isDisabled={isSaving || Boolean(collection.prizeType)}
                        className="min-w-0 flex-1"
                      >
                        {Object.entries(DRAW_TYPE_NAMES).map(([id, name]) => (
                          <SimpleSelectItem key={id} id={id} textValue={name} />
                        ))}
                      </SimpleSelect>
                      {isDoorPrizes ? (
                        <SimpleSelect
                          label="Who can win"
                          selectedKey={geekGuidesOnly ? "geekGuides" : "all"}
                          onSelectionChange={(key) => {
                            if (key != null) {
                              setGeekGuidesOnly(key === "geekGuides");
                            }
                          }}
                          isDisabled={isSaving}
                          className="min-w-0 flex-2"
                        >
                          <SimpleSelectItem id="all" textValue="All checked-in attendees" />
                          <SimpleSelectItem
                            id="geekGuides"
                            textValue="Geek guides only"
                          />
                        </SimpleSelect>
                      ) : null}
                    </div>
                  ) : null}

                  {isDoorPrizes && !certified && !collection.archived ? (
                    <SimpleCheckbox
                      id="draw-one-per-convention"
                      label="Limit to one door prize per attendee for the whole convention"
                      isSelected={onePerConvention}
                      onChange={setOnePerConvention}
                      isDisabled={isSaving}
                    />
                  ) : null}

                  {isDoorPrizes && !certified && !collection.archived ? (
                    <p className="text-sm">
                      Only checked-in badges are entered. Scanning a badge&apos;s
                      QR code checks it in, or an admin can on the attendee.
                    </p>
                  ) : null}

                  {blocked && !certified ? <p role="alert">{blocked}</p> : null}
                  {wrongType ? <p role="alert">{wrongType}</p> : null}

                  {!certified && !blocked ? (
                    <div>
                      {isDoorPrizes ? null : (
                        <div className="flex gap-3">
                          <SimpleTextField
                            label="Shortest play (minutes)"
                            placeholder="No limit"
                            value={minText}
                            onChange={setMinText}
                            isDisabled={isSaving}
                            className="min-w-0 flex-1"
                          />
                          <SimpleTextField
                            label="Longest play (minutes)"
                            placeholder="No limit"
                            value={maxText}
                            onChange={setMaxText}
                            isDisabled={isSaving}
                            className="min-w-0 flex-1"
                          />
                        </div>
                      )}
                      {limitError ? <p role="alert">{limitError}</p> : null}
                      {current ? (
                        <>
                          <p className="mb-4">
                            {isDoorPrizes
                              ? `A redraw would use ${summary.eligiblePlayers} eligible checked-in badges.`
                              : `A redraw would use ${summary.plays} plays and ${summary.eligiblePlayers} eligible players.`}
                          </p>
                          <SimpleTextField
                            label="Reason for redrawing"
                            value={reason}
                            onChange={setReason}
                            isDisabled={isSaving}
                          />
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </Modal.Body>
            <Modal.Footer>
              {isReady && !current ? (
                <Button
                  variant="primary"
                  isDisabled={!canDraw || summary.copies === 0}
                  onPress={() => post("", options, "Unable to draw")}
                >
                  Run Draw
                </Button>
              ) : null}
              {isReady && current && !certified ? (
                <>
                  <Button
                    variant="danger"
                    isDisabled={!canDraw || !reason.trim()}
                    onPress={() =>
                      post(
                        "/redraw",
                        { drawId: current.id, reason: reason.trim(), ...options },
                        "Unable to redraw"
                      )
                    }
                  >
                    Redraw
                  </Button>
                  {canCertify ? (
                    <Button
                      variant="primary"
                      isDisabled={!canCertifyNow}
                      onPress={() => onCertify(current)}
                    >
                      Certify
                    </Button>
                  ) : null}
                </>
              ) : null}
              <Button variant="secondary" onPress={onClose}>
                Close
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
