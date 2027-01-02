"use client";
import React, { useEffect, useId, useState } from "react";
import { Button, Modal, Spinner } from "@heroui/react";
import { SimpleSelect, SimpleSelectItem } from "@/components/ui/simple-select";
import { useAuth } from "@/utilities/swr/useAuth";
import { useDisclosure } from "@/utilities/useDisclosure";
import frontendFetch from "@/utilities/frontendFetch";
import { canPrintLabel, LabelCopy, printCopyLabels } from "@/utilities/copyLabels";
import { LABELS_PER_SHEET } from "@/utilities/labelSheets";
import { CollectionWithRelations, Convention, Copy, GameWithCopies } from "@/types/models";

// The most games the backend returns at once.
const GAMES_PER_PAGE = 500;

const NO_CONVENTION = "none";

type CopyToPrint = Pick<
  Copy,
  "barcode" | "barcodeLabel" | "collectionId" | "winnable"
> & { game: { name: string } };

async function getJson<T>(url: string, token: string, signal: AbortSignal) {
  const res = await frontendFetch("GET", url, null, token, signal);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  return (await res.json()) as T;
}

async function fetchCollectionCopies(
  collectionId: number,
  token: string,
  signal: AbortSignal
) {
  const copies: CopyToPrint[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const data = await getJson<{ games: GameWithCopies[]; totalPages: number }>(
      `/collection/${collectionId}/copiesByGames?limit=${GAMES_PER_PAGE}&page=${page}&filter=&fresh=true`,
      token,
      signal
    );
    for (const game of data.games) {
      copies.push(...game.copies.map((copy) => ({ ...copy, game })));
    }
    totalPages = data.totalPages;
  }
  return copies;
}

/** The copies' collections, and the conventions those are at, latest first. */
async function fetchCollections(
  ids: number[],
  token: string,
  signal: AbortSignal
) {
  const collections = await Promise.all(
    ids.map((id) =>
      getJson<CollectionWithRelations>(`/collection/${id}`, token, signal)
    )
  );
  const conventionIds = new Set(
    collections.flatMap((c) => (c.conventions ?? []).map((l) => l.conventionId))
  );
  const conventions = await Promise.all(
    [...conventionIds].map((id) =>
      getJson<Convention>(`/con/${id}`, token, signal)
    )
  );
  conventions.sort((a, b) => b.startDate.localeCompare(a.startDate));
  return { collections, conventions };
}

type PrintLabelsModalProps = {
  /** What the labels are for. */
  title: string;
  disclosure: ReturnType<typeof useDisclosure>;
} & (
  | { copies: CopyToPrint[]; collectionId?: undefined }
  /** Prints every copy in the collection. */
  | { collectionId: number; copies?: undefined }
);

/** Prints barcode labels for copies, starting anywhere on the first sheet. */
export default function PrintLabelsModal(props: PrintLabelsModalProps) {
  const { title, copies: copiesIn, collectionId, disclosure } = props;

  const [loadedCopies, setLoadedCopies] = useState<CopyToPrint[] | null>(null);
  const [details, setDetails] = useState<Awaited<
    ReturnType<typeof fetchCollections>
  > | null>(null);
  const [convention, setConvention] = useState(NO_CONVENTION);
  const [loadFailed, setLoadFailed] = useState(false);
  const [startAt, setStartAt] = useState(1);
  const radioName = useId();

  const token = useAuth()?.data?.token;

  // Parents hand down a new array on every render; key on the ids so that
  // doesn't load everything again.
  const collectionKey =
    collectionId !== undefined
      ? String(collectionId)
      : [...new Set(copiesIn?.map((copy) => copy.collectionId))].join(",");

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();
    const { signal } = controller;
    setLoadFailed(false);
    Promise.all([
      collectionId !== undefined
        ? fetchCollectionCopies(collectionId, token, signal)
        : null,
      fetchCollections(
        collectionKey.split(",").filter(Boolean).map(Number),
        token,
        signal
      ),
    ])
      .then(([newCopies, newDetails]) => {
        if (signal.aborted) return;
        setLoadedCopies(newCopies);
        setDetails(newDetails);
        const [latest] = newDetails.conventions;
        setConvention(latest ? String(latest.id) : NO_CONVENTION);
      })
      .catch(() => {
        if (!signal.aborted) setLoadFailed(true);
      });
    return () => controller.abort();
  }, [collectionId, collectionKey, token]);

  // Render nothing while closed so HeroUI Modal/DialogTrigger does not mount
  // a (hidden, thus non-focusable) trigger.
  if (!disclosure.isOpen) return null;

  const chosen = details?.conventions.find((c) => String(c.id) === convention);
  const copies =
    details &&
    (copiesIn ?? loadedCopies)?.map((copy): LabelCopy => {
      const collection = details.collections.find(
        (c) => c.id === copy.collectionId
      );
      return {
        barcode: copy.barcode,
        barcodeLabel: copy.barcodeLabel,
        game: copy.game,
        // Copies kept out of drawings aren't prizes.
        prizeType:
          collection?.allowWinning && copy.winnable
            ? collection.prizeType
            : null,
        // A game's copies can be in collections at different conventions.
        conventionName: collection?.conventions?.some(
          (link) => link.conventionId === chosen?.id
        )
          ? chosen?.name
          : undefined,
      };
    });
  const printable = copies?.filter(canPrintLabel) ?? [];
  const unprintable = copies?.filter((copy) => !canPrintLabel(copy)) ?? [];
  const sheets = Math.ceil((startAt - 1 + printable.length) / LABELS_PER_SHEET);

  return (
    <Modal state={disclosure}>
      {/* hidden trigger so HeroUI DialogTrigger has a pressable child; see game-modal.tsx */}
      <Modal.Trigger tabIndex={-1} />
      <Modal.Backdrop>
        <Modal.Container scroll="outside">
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Print Labels - {title}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {copies ? (
                <div className="flex flex-col gap-3">
                  {printable.length > 0 ? (
                    <>
                      <p>
                        {printable.length}{" "}
                        {printable.length === 1 ? "label" : "labels"} on{" "}
                        {sheets} {sheets === 1 ? "sheet" : "sheets"}.
                      </p>
                      {details && details.conventions.length > 0 ? (
                        <SimpleSelect
                          label="Convention on labels"
                          selectedKey={convention}
                          onSelectionChange={(key) => {
                            if (key != null) setConvention(String(key));
                          }}
                        >
                          {[
                            ...details.conventions.map((con) => (
                              <SimpleSelectItem
                                key={con.id}
                                id={String(con.id)}
                                textValue={con.name}
                              />
                            )),
                            <SimpleSelectItem
                              key={NO_CONVENTION}
                              id={NO_CONVENTION}
                              textValue="None"
                            />,
                          ]}
                        </SimpleSelect>
                      ) : null}
                      <fieldset>
                        <legend className="mb-2">Start at label</legend>
                        <div className="grid grid-cols-3 gap-1">
                          {Array.from({ length: LABELS_PER_SHEET }, (_, i) => {
                            const position = i + 1;
                            const isUsed =
                              position >= startAt &&
                              position < startAt + printable.length;
                            return (
                              <label
                                key={position}
                                className={`relative cursor-pointer rounded border border-gwlightblue py-1 text-center text-sm hover:border-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white ${
                                  isUsed ? "bg-gwgreen text-gwdarkblue" : ""
                                } ${position === startAt ? "font-bold" : ""}`}
                              >
                                <input
                                  type="radio"
                                  name={radioName}
                                  value={position}
                                  checked={position === startAt}
                                  onChange={() => setStartAt(position)}
                                  className="sr-only"
                                />
                                {position}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                      <p className="text-sm">
                        Highlighted labels will be printed on the first sheet.
                        Labels fit Avery 6460 sheets. Print them at 100% scale.
                      </p>
                    </>
                  ) : (
                    <p>There are no labels to print.</p>
                  )}
                  {unprintable.length > 0 ? (
                    <div>
                      <p>
                        These copies are left out, because their barcodes are
                        too long or have characters that Code 39 doesn&apos;t
                        allow, such as lowercase letters:
                      </p>
                      <ul className="list-disc pl-5">
                        {unprintable.map((copy) => (
                          <li key={copy.barcodeLabel}>
                            {copy.game.name} ({copy.barcodeLabel})
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : loadFailed ? (
                <p role="alert">Could not load the labels.</p>
              ) : (
                <Spinner aria-label="Loading labels" />
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="primary"
                onPress={() => printCopyLabels(printable, startAt)}
                isDisabled={printable.length === 0}
              >
                Print
              </Button>
              <Button variant="secondary" onPress={disclosure.onClose}>
                Close
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
