"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import GameCard from "./game-card";
import {
  Spinner,
  Input,
  Label,
  TextField,
} from "@heroui/react";
import { SimpleSelect, SimpleSelectItem } from "@/components/ui/simple-select";
import { FloatingActions } from "@/components/ui/floating-actions";
import { useDisclosure } from "@/utilities/useDisclosure";
import { useAuth } from "@/utilities/swr/useAuth";
import frontendFetch from "@/utilities/frontendFetch";
import { IoMdAddCircle } from "react-icons/io";
import CopyModal from "../copy/copy-modal";
import usePermissions from "@/utilities/swr/usePermissions";
import { CollectionWithRelations, GameWithCopies } from "@/types/models";
import Pagination from "../ui/pagination";
import { RiBarcodeBoxLine } from "react-icons/ri";
import { TbPackageExport, TbPackageImport } from "react-icons/tb";
import CollectionModal from "../../components/collection/collection-modal";
import DrawModal from "../collection/draw-modal";
import ExportPlaysModal from "../collection/export-plays-modal";
import PrintLabelsModal from "../copy/print-labels-modal";
import { FaGift } from "react-icons/fa6";

const POLL_MS = 60_000;

// Longer than the backend keeps a page of a collection (10 seconds), so
// someone who just changed something isn't shown the page from before it.
const FRESH_AFTER_EDIT_MS = 15_000;

interface GameGridProps {
  collectionId?: number;
  organizationId?: number;
  showHeader?: boolean;
}

export default function GameGrid(props: GameGridProps) {
  const { collectionId, organizationId, showHeader } = props;

  const [games, setData] = useState<GameWithCopies[] | null>(null);
  const [header, setHeader] = useState("");
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isLoading, setLoading] = useState(true);
  const [maxResults, setMaxResults] = React.useState<string>("50");
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [pollCount, setPollCount] = useState(0);
  const [editCount, setEditCount] = useState(0);
  const freshUntil = useRef(0);
  const [readOnly, setReadOnly] = useState(true);
  const [collection, setCollection] = useState<CollectionWithRelations | null>(null);
  const [isCollectionLoading, setCollectionLoading] = useState(Boolean(collectionId));

  const { permissions } = usePermissions();

  const session = useAuth();

  // The read-only collection route has no org in its URL; fall back to the
  // fetched collection's org so permissions and the create/import modals
  // get a real id instead of undefined/NaN.
  const effectiveOrgId = organizationId || collection?.organizationId;

  useEffect(() => {
    if (permissions.user?.data) {
      if (permissions.user.data.superAdmin) {
        setReadOnly(false);
      } else if (effectiveOrgId) {
        if (
          permissions.organizations.data?.filter(
            (d) =>
              d.organizationId == effectiveOrgId && d.admin === true
          ).length > 0
        ) {
          setReadOnly(false);
        } else {
          setReadOnly(true);
        }
      } else {
        setReadOnly(true);
      }
    }
  }, [permissions.user?.data, permissions.organizations?.data, effectiveOrgId]);

  // Organization admins may draw at any convention using the collection, and
  // convention admins at their own.
  const drawConventionIds = (collection?.conventions ?? [])
    .map((c) => c.conventionId)
    .filter(
      (id) =>
        !readOnly ||
        permissions.conventions.data?.some(
          (d) => d.conventionId == id && d.admin === true
        )
    );
  const canDraw =
    Boolean(collectionId && collection?.allowWinning) &&
    (!readOnly || drawConventionIds.length > 0);

  // Stable identity: GameCard is memoized and receives this as a prop.
  const onModalClose = useCallback(() => {
    freshUntil.current = Date.now() + FRESH_AFTER_EDIT_MS;
    setEditCount((n) => n + 1);
  }, []);

  const importDisclosure = useDisclosure({
    onClose: onModalClose,
  });

  const {
    isOpen: isOpenImport,
    onOpen: onOpenImport,
    onClose: onCloseImport,
  } = importDisclosure;

  const drawDisclosure = useDisclosure({
    onClose: onModalClose,
  });

  const { isOpen: isOpenDraw, onOpen: onOpenDraw } = drawDisclosure;

  const exportDisclosure = useDisclosure();

  const { isOpen: isOpenExport, onOpen: onOpenExport } = exportDisclosure;

  const labelsDisclosure = useDisclosure();

  const { isOpen: isOpenLabels, onOpen: onOpenLabels } = labelsDisclosure;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchText), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  // A new search or page size invalidates the current page offset; go back to
  // the first page. (setPage(1) is a no-op when already on page 1, so this
  // doesn't cause an extra fetch in the common case.)
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, maxResults]);

  useEffect(() => {
    setLoading(true);
  }, [maxResults]);

  // The collection's own details rarely change, so they aren't polled.
  useEffect(() => {
    const token = session?.data?.token;
    if (!token || !collectionId) return;

    frontendFetch("GET", "/collection/" + collectionId, null, token)
      .then((res) => res.json())
      .then((data) => setCollection(data))
      .catch(() => {})
      .then(() => setCollectionLoading(false));
  }, [session?.data?.token, collectionId, editCount]);

  useEffect(() => {
    const token = session?.data?.token;
    if (!token) return;

    if (collectionId) {
      frontendFetch(
        "GET",
        "/collection/" +
          collectionId +
          "/copiesByGames" +
          "?limit=" + maxResults +
          "&page=" + page +
          "&filter=" + encodeURIComponent(debouncedSearch) +
          (Date.now() < freshUntil.current ? "&fresh=true" : ""),
        null,
        token
      )
        .then((res) => res.json())
        .then((data) => {
          setHeader("Collection: " + data.name);
          setData(data.games);
          setTotal(data.total ?? 0);
          setTotalPages(data.totalPages ?? 1);
          setLoading(false);
        })
        .catch(() => {});
    } else {
      frontendFetch(
        "GET",
        "/game/withCopies" +
          "?orgId=" + organizationId +
          "&limit=" + maxResults +
          "&page=" + page +
          "&filter=" + encodeURIComponent(debouncedSearch),
        null,
        token
      )
        .then((res) => res.json())
        .then((data) => {
          setData(data.data);
          setTotal(data.total ?? 0);
          setTotalPages(data.totalPages ?? 1);
          setLoading(false);
        })
        .catch(() => {});
    }
  }, [
    session?.data?.token,
    collectionId,
    organizationId,
    maxResults,
    debouncedSearch,
    page,
    pollCount,
    editCount,
  ]);

  // Keeps availability current, but only while someone is looking: a tab left
  // open in the background, or on a locked phone, catches up when it's back.
  useEffect(() => {
    let missed = false;
    const poll = () => {
      missed = document.visibilityState !== "visible";
      if (!missed) setPollCount((n) => n + 1);
    };
    const onVisibilityChange = () => {
      if (missed) poll();
    };

    const interval = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const createDisclosure = useDisclosure({
    onClose: onModalClose,
  });

  const { isOpen: isOpenCreate, onOpen: onOpenCreate } = createDisclosure;

  if (isLoading || isCollectionLoading) {
    return (
      <div className="flex justify-center w-full pt-10">
        <Spinner aria-label="Loading..." />
      </div>
    );
  }

  return (
    <div>
      {showHeader ? <h1>{header}</h1> : ""}
      <div className="flex gap-5 mb-10">
        <TextField
          name="search"
          aria-label="Search Games"
          onChange={setSearchText}
          className="flex-[2] min-w-0"
        >
          <Label>Search Games</Label>
          <Input className={"bg-gwdarkgreen"} placeholder="Type a game name" />
        </TextField>
        <SimpleSelect
          name="maxResults"
          label="Max Results"
          selectedKey={maxResults}
          onSelectionChange={(key) => {
            if (key != null) {
              setMaxResults(String(key));
            }
          }}
          className="flex-1 min-w-0"
        >
          <SimpleSelectItem id="50" textValue="50 Games" />
          <SimpleSelectItem id="100" textValue="100 Games" />
          <SimpleSelectItem id="500" textValue="500 Games" />
        </SimpleSelect>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        noun="games"
        onPageChange={setPage}
      />

      <div className="flex flex-wrap gap-5">
        {games?.map(
          (g) => {
            return (
              <GameCard
                key={g.id}
                gameIn={g}
                gameId={g.id}
                archived={collection?.archived}
                onModalClose={onModalClose}
              />
            );
          }
        )}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        noun="games"
        onPageChange={setPage}
      />

      {!readOnly || canDraw ? (
        <FloatingActions
          actions={[
            // FaGift fills its whole box and RiBarcodeBoxLine most of it, unlike
            // the other icons, which have wider margins; scaled down to match.
            ...(canDraw
              ? [{ label: "Draw Prizes", icon: <FaGift aria-hidden="true" className="scale-75" />, onPress: onOpenDraw }]
              : []),
            ...(!readOnly && collectionId
              ? [
                  { label: "Print Collection Labels", icon: <RiBarcodeBoxLine aria-hidden="true" className="scale-90" />, onPress: onOpenLabels },
                  { label: "Export Collection Plays", icon: <TbPackageExport aria-hidden="true" />, onPress: onOpenExport },
                  { label: "Import Copies", icon: <TbPackageImport aria-hidden="true" />, onPress: onOpenImport },
                ]
              : []),
            ...(!readOnly
              ? [{ label: "Create Game", icon: <IoMdAddCircle aria-hidden="true" />, onPress: onOpenCreate }]
              : []),
          ]}
        />
      ) : null}

      {isOpenCreate && (
        <CopyModal
          disclosure={createDisclosure}
          organizationId={effectiveOrgId}
          // An archived collection can't take new copies.
          defaultCollection={
            collectionId && collection && !collection.archived
              ? collection
              : undefined
          }
        />
      )}

      {isOpenDraw && canDraw && collection && (
        <DrawModal
          disclosure={drawDisclosure}
          collection={collection}
          conventionIds={drawConventionIds}
          canCertify={!readOnly}
        />
      )}

      {isOpenExport && collectionId && (
        <ExportPlaysModal
          disclosure={exportDisclosure}
          collectionId={collectionId}
          conventionIds={(collection?.conventions ?? []).map(
            (c) => c.conventionId
          )}
        />
      )}

      {isOpenLabels && collectionId && (
        <PrintLabelsModal
          disclosure={labelsDisclosure}
          title={collection?.name ?? "Collection"}
          collectionId={collectionId}
        />
      )}

      {isOpenImport && (
        <CollectionModal
          disclosure={importDisclosure}
          organizationId={effectiveOrgId}
          collectionId={collectionId}
          importFile={true}
          importCopiesOnly={true}
        />
      )}
    </div>
  );
}
