"use client";
import React, { useEffect, useState } from "react";
import { Button, Modal } from "@heroui/react";
import { SimpleSelect, SimpleSelectItem } from "@/components/ui/simple-select";
import { useAuth } from "@/utilities/swr/useAuth";
import { useDisclosure } from "@/utilities/useDisclosure";
import frontendFetch from "@/utilities/frontendFetch";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";

const ALL_CONVENTIONS = "all";

interface ExportPlaysModalProps {
  collectionId: number;
  /** The conventions the collection is attached to. */
  conventionIds: number[];
  disclosure: ReturnType<typeof useDisclosure>;
}

/** Downloads a collection's plays as CSV, from one convention or all of them. */
export default function ExportPlaysModal(props: ExportPlaysModalProps) {
  const { collectionId, conventionIds, disclosure } = props;
  const { onClose } = disclosure;

  // All of them stays available, for plays from before a collection was
  // detached from a convention.
  const [choice, setChoice] = useState(
    conventionIds.length === 1 ? String(conventionIds[0]) : ALL_CONVENTIONS
  );
  const [conventionNames, setConventionNames] = useState<
    Record<string, string>
  >({});
  const [isExporting, setExporting] = useState(false);

  const token = useAuth()?.data?.token;

  // The parent refetches its collection regularly, handing down a new array
  // each time; key on the ids so that doesn't refetch the names.
  const conventionKey = conventionIds.join(",");
  useEffect(() => {
    if (!token) return;

    for (const id of conventionKey.split(",").filter(Boolean)) {
      frontendFetch("GET", `/con/${id}`, null, token)
        .then((res) => (res.ok ? res.json() : null))
        .then((con) => {
          if (con) setConventionNames((names) => ({ ...names, [id]: con.name }));
        })
        .catch(() => {});
    }
  }, [conventionKey, token]);

  // The endpoint returns { csvText, collectionName } JSON rather than a file.
  const onExport = async () => {
    if (!token) return;
    const isAll = choice === ALL_CONVENTIONS;

    setExporting(true);
    try {
      const res = await frontendFetch(
        "GET",
        `/collection/${collectionId}/exportPlays` +
          (isAll ? "" : `?conventionId=${choice}`),
        null,
        token
      );
      if (!res.ok) {
        toastSaveError(res);
        return;
      }
      const { csvText, collectionName } = await res.json();

      const url = URL.createObjectURL(
        new Blob([csvText], { type: "text/csv" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = [
        collectionName ?? "collection",
        ...(isAll ? [] : [conventionNames[choice] ?? `convention-${choice}`]),
        "plays.csv",
      ].join("-");
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onClose();
    } catch {
      toastNetworkError();
    } finally {
      setExporting(false);
    }
  };

  // Render nothing while closed so HeroUI Modal/DialogTrigger does not mount
  // a (hidden, thus non-focusable) trigger.
  if (!disclosure.isOpen) return null;

  return (
    <Modal state={disclosure}>
      {/* hidden trigger so HeroUI DialogTrigger has a pressable child; see game-modal.tsx */}
      <Modal.Trigger tabIndex={-1} />
      <Modal.Backdrop>
        <Modal.Container scroll="outside">
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Export Collection Plays</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <SimpleSelect
                label="Convention"
                selectedKey={choice}
                onSelectionChange={(key) => {
                  if (key != null) setChoice(String(key));
                }}
                isDisabled={isExporting}
                className="mb-4"
              >
                {[
                  <SimpleSelectItem
                    key={ALL_CONVENTIONS}
                    id={ALL_CONVENTIONS}
                    textValue="All conventions"
                  />,
                  ...conventionIds.map((id) => (
                    <SimpleSelectItem
                      key={id}
                      id={String(id)}
                      textValue={conventionNames[id] ?? `Convention #${id}`}
                    />
                  )),
                ]}
              </SimpleSelect>
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="primary"
                onPress={onExport}
                isDisabled={isExporting}
              >
                Export
              </Button>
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
