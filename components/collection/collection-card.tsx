"use client";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/utilities/swr/useAuth";
import frontendFetch from "@/utilities/frontendFetch";
import {
  toastDeleteError,
  toastDeleteNetworkError,
  toastDetachError,
  toastDetachNetworkError,
} from "@/utilities/toastFetchError";
import { Skeleton } from "@heroui/react";
import { SimpleTooltip } from "@/components/ui/simple-tooltip";
import { useDisclosure } from "@/utilities/useDisclosure";
import { BiSolidMessageAltError } from "react-icons/bi";
import { IoLibrary } from "react-icons/io5";
import { GrDetach } from "react-icons/gr";
import usePermissions from "@/utilities/swr/usePermissions";
import { useCollection } from "@/utilities/swr/useCollection";
import { FaCheckCircle, FaEdit, FaLock } from "react-icons/fa";
import CollectionModal from "./collection-modal";
import { FaDice, FaGift, FaTrashCan, FaTrophy } from "react-icons/fa6";
import Link from "next/link";
import { CollectionWithCount } from "@/types/models";
import { DRAW_TYPE_NAMES } from "@/utilities/constants";

interface CollectionCardProps {
  collectionIn: CollectionWithCount;
  conventionId?: number;
  onDeleted: () => void;
  /**
   * When the parent already knows the permission state for these collections
   * (e.g. ConventionInfo, where every card shares one convention/org), pass it in.
   * The card then skips its own usePermissions subscription — avoiding N duplicate
   * /permissions fetches + re-renders across a list.
   */
  readOnly?: boolean;
}

function CollectionCard(props: CollectionCardProps) {
  const { collectionIn, conventionId, onDeleted } = props;
  const readOnlyOverride = props.readOnly;
  const hasReadOnlyOverride = readOnlyOverride !== undefined;

  // collectionIn is always supplied by callers, so seed the SWR cache from it as
  // fallbackData (no fetch on mount — see useCollection). This avoids the skeleton
  // flash + second render per card that landed in the accordion-expand commit and
  // dropped animation frames, and gives onModalClose a single SWR-consistent
  // refresh path (mutate) instead of a raw frontendFetch.
  const { collection, isLoading, mutate } = useCollection(
    collectionIn.id,
    collectionIn
  );
  const [readOnly, setReadOnly] = useState(readOnlyOverride ?? true);
  const { permissions, isLoading: isLoadingPermissions } = usePermissions({
    enabled: !hasReadOnlyOverride,
  });

  const session = useAuth();

  useEffect(() => {
    // Keep the card in sync when the parent hands down fresh data (e.g. after its
    // own refresh) without firing a request — the prop stays the source of truth.
    mutate(collectionIn, { revalidate: false });
  }, [collectionIn, mutate]);

  useEffect(() => {
    // Parent supplied the permission state — mirror it and skip the per-card
    // computation entirely (usePermissions is disabled in this case anyway).
    if (hasReadOnlyOverride) {
      setReadOnly(readOnlyOverride ?? true);
      return;
    }
    if (permissions.user?.data) {
      if (permissions.user.data.superAdmin) {
        setReadOnly(false);
      } else if (collection) {
        if (
          permissions.organizations.data?.filter(
            (d) =>
              d.organizationId == collection.organizationId && d.admin === true
          ).length > 0
        ) {
          setReadOnly(false);
        } else {
          if (
            permissions.conventions.data?.filter(
              (d) =>
                collection?.conventions?.some(
                  (c: { conventionId: number }) =>
                    d.conventionId == c.conventionId
                ) && d.admin === true
            ).length > 0
          ) {
            setReadOnly(false);
          } else {
            setReadOnly(true);
          }
        }
      }
    } else {
      setReadOnly(true);
    }
  }, [permissions.user?.data, permissions.organizations?.data, permissions.conventions?.data, collection, hasReadOnlyOverride, readOnlyOverride]);

  const onModalClose = () => {
    mutate();
  };

  const disclosure = useDisclosure({
    onClose: onModalClose,
  });

  const { isOpen: isOpen, onOpen: onOpen, onClose: onClose } = disclosure;

  const detachCollection = (collectionId: number) => {
    if (confirm("Are you sure you want to detach this collection?")) {
      frontendFetch(
        "DELETE",
        "/con/" + conventionId + "/conventionCollection/" + collectionId,
        {},
        session?.data?.token
      )
        .then((res) => {
          if (!res.ok) {
            toastDetachError(res);
            return;
          }
          onDeleted();
        })
        .catch(() => {
          toastDetachNetworkError();
        });
    }
  };

  const deleteCollection = (collectionId: number) => {
    if (confirm("Are you sure you want to delete this collection?")) {
      frontendFetch(
        "DELETE",
        "/collection/" + collectionId,
        {},
        session?.data?.token
      )
        .then((res) => {
          if (!res.ok) {
            toastDeleteError(res);
            return;
          }
          onDeleted();
        })
        .catch(() => {
          toastDeleteNetworkError();
        });
    }
  };

  if (isLoading || isLoadingPermissions) {
    return (
      <div className="flex items-center border-2 w-full sm:w-80 h-32 sm:mr-5 mb-5 bg-gwdarkblue hover:bg-gwgreen/20 border-slate-800">
        <div className="flex-col p-3 w-24">
          <IoLibrary size={64} className="text-slate-800" />
        </div>
        <div className="flex-col pr-3 w-full">
          <Skeleton className="rounded-lg">
            <div className="inline-block align-middle h-full"></div>
          </Skeleton>
        </div>
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="flex items-center border-2 w-full sm:w-100 h-32 sm:mr-5 mb-5 bg-gwdarkblue hover:bg-gwgreen/20 border-slate-800">
        <div className="flex-col p-3 w-24">
          <BiSolidMessageAltError size={64} className="text-slate-500" />
        </div>
        <div className="flex-col pr-3 w-full">
          <div className="inline-block align-middle h-full">
            <span className="inline-block align-middle h-full">
              Error loading collection
            </span>
          </div>
        </div>
      </div>
    );
  }

  const isCertified = Boolean(collection.draws?.length);

  return (
    <Link
      className="block w-full sm:w-100 sm:mr-5 mb-5"
      href={
        readOnly
          ? "/dashboard/collection/" + collection.id
          : "/dashboard/organization/" +
            collection.organizationId +
            "/collection/" +
            collection.id
      }
    >
      <div className="relative flex items-center border-2 border-gwblue w-full min-h-32 bg-gwdarkblue hover:bg-gwgreen/20 cursor-pointer pointer-coarse:flex-wrap">
        <div className="flex-col p-3 w-24">
          <IoLibrary size={64} />
        </div>
        <div className="flex-col pr-3 w-70 pointer-coarse:w-auto pointer-coarse:flex-1 pointer-coarse:min-w-20 pointer-coarse:wrap-anywhere">
          <span className="inline-block align-middle h-full">
            <p className="font-bold">
              {collection.name !== ""
                ? collection.name
                : "[unknown collection]"}
            </p>
            <p><span className="text-gwlightblue">Copies:</span> {collection._count.copies}</p>
          </span>
          {collection.archived ||
          collection.allowWinning ||
          collection.prizeType ||
          isCertified ? (
            <div className="mt-1 flex flex-wrap gap-1 text-xs">
              {collection.archived ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-gwlightred px-2 py-0.5 text-gwlightred">
                  <FaLock aria-hidden="true" /> Archived
                </span>
              ) : null}
              {collection.allowWinning ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-gwgreen px-2 py-0.5 text-gwgreen">
                  <FaTrophy aria-hidden="true" /> Allows winning
                </span>
              ) : null}
              {collection.prizeType === "PLAY_AND_WIN" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-gwlightblue px-2 py-0.5 text-gwlightblue">
                  <FaDice aria-hidden="true" /> {DRAW_TYPE_NAMES.PLAY_AND_WIN}
                </span>
              ) : null}
              {collection.prizeType === "DOOR_PRIZES" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-gwlightorange px-2 py-0.5 text-gwlightorange">
                  <FaGift aria-hidden="true" /> {DRAW_TYPE_NAMES.DOOR_PRIZES}
                </span>
              ) : null}
              {isCertified ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-gwgreen bg-gwgreen px-2 py-0.5 text-gwdarkblue">
                  <FaCheckCircle aria-hidden="true" /> Certified
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        {!readOnly ? (
          <div className="absolute inset-y-5 right-5 flex flex-col gap-3 pointer-coarse:static pointer-coarse:basis-full pointer-coarse:flex-row pointer-coarse:flex-wrap pointer-coarse:gap-x-4 pointer-coarse:gap-y-0 pointer-coarse:px-3 empty:hidden">
            {!collection.archived ? (
              <SimpleTooltip
                content={"Edit " + collection.name}
                delay={1000}
                ariaLabel={"Edit " + collection.name}
                triggerClassName="hover:text-gwgreen hover:cursor-pointer"
                label="Edit"
                onPress={onOpen}
              >
                <FaEdit aria-hidden="true" />
              </SimpleTooltip>
            ) : null}
            {collection._count.copies === 0 &&
            collection._count.conventions === 0 ? (
              <SimpleTooltip
                content={"Delete " + collection.name}
                delay={1000}
                ariaLabel={"Delete " + collection.name}
                triggerClassName="hover:text-gwgreen hover:cursor-pointer"
                label="Delete"
                onPress={() => deleteCollection(collection.id)}
              >
                <FaTrashCan aria-hidden="true" />
              </SimpleTooltip>
            ) : null}
            {conventionId ? (
              <SimpleTooltip
                content={"Detach " + collection.name}
                delay={1000}
                ariaLabel={"Detach " + collection.name}
                triggerClassName="mt-auto pointer-coarse:mt-0 hover:text-gwlightblue hover:cursor-pointer"
                label="Detach"
                onPress={() => detachCollection(collection.id)}
              >
                <GrDetach aria-hidden="true" />
              </SimpleTooltip>
            ) : null}
          </div>
        ) : null}
      </div>
      {/* Only mount the modal while open. Rendering one per card unconditionally
          is wasted mount work across a grid and, like the modals in ConventionInfo,
          spams react-aria warnings from its hidden trigger when closed. */}
      {isOpen && (
        <CollectionModal
          collectionIn={collection}
          organizationId={collection.organizationId}
          disclosure={disclosure}
        />
      )}
    </Link>
  );
}

// Memoized: a CollectionCard's props (collectionIn, conventionId, onDeleted) are
// stable between parent renders, so opening a modal (or any other state change) in
// the parent grid/ConventionInfo no longer re-renders every card in the list.
export default React.memo(CollectionCard);
