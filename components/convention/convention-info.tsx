"use client";
import frontendFetch from "@/utilities/frontendFetch";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import { useAuth } from "@/utilities/swr/useAuth";
import React, { useEffect, useMemo, useState } from "react";
import CollectionCard from "../collection/collection-card";
import { Button, Link, Modal } from "@heroui/react";
import { SimpleTooltip } from "@/components/ui/simple-tooltip";
import { TouchLabel, touchTargetClass } from "@/components/ui/touch-label";
import { SimpleSelect, SimpleSelectItem } from "@/components/ui/simple-select";
import { useDisclosure } from "@/utilities/useDisclosure";
import { useIsInstalledApp } from "@/utilities/useIsInstalledApp";
import { GrAttachment } from "react-icons/gr";
import usePermissions from "@/utilities/swr/usePermissions";
import { useConvention } from "@/utilities/swr/useConvention";
import { useLegacyUrls } from "./legacy-urls-context";
import ConventionModal from "./convention-modal";
import { FaClipboardCheck, FaEdit, FaRegIdBadge, FaTrophy, FaUsersCog } from "react-icons/fa";
import { GiMeeple } from "react-icons/gi";
import { IoMdAddCircle } from "react-icons/io";
import CollectionModal from "../collection/collection-modal";
import { TbPackageImport, TbShoppingCartCode } from "react-icons/tb";
import { DateFormatter } from "@internationalized/date";
import {
  MdAdminPanelSettings,
  MdOutlineShoppingCartCheckout,
} from "react-icons/md";
import {
  CollectionWithCount,
  Convention,
  ConventionWithCollections,
} from "@/types/models";

// Separates groups of icons: a vertical line, or on touch devices, where the
// icons are labelled and wrap, a horizontal one on a row of its own.
const dividerClass =
  "mx-2 self-stretch border-r border-gwblue pointer-coarse:mx-0 pointer-coarse:w-full pointer-coarse:border-r-0 pointer-coarse:border-t";

interface ConventionInfoProps {
  id: number;
  // The parent list already has the convention header (name/theme/dates). Passing
  // it lets the panel paint instantly instead of showing a blank "Loading…" while
  // /con/:id fetches — only the collection cards stream in.
  conventionIn?: Convention;
  hideTitle?: boolean;
  hideSubtitle?: boolean;
  /** Called when the edit modal closes, so a parent list can refresh too. */
  onEditClose?: () => void;
}

export default function ConventionInfo(props: ConventionInfoProps) {
  const { id, conventionIn, hideTitle, hideSubtitle, onEditClose } = props;

  const fallback = useMemo(
    () =>
      conventionIn
        ? ({ ...conventionIn, collections: [] } as ConventionWithCollections)
        : undefined,
    [conventionIn]
  );
  const { convention, isLoading, mutate } = useConvention(id, fallback);
  const [collectionIdToAttach, setCollectionIdToAttach] = useState<
    number | null
  >(null);
  const [collections, setCollections] = useState<CollectionWithCount[] | null>(
    null,
  );
  const [filteredCollections, setFilteredCollections] = useState<
    CollectionWithCount[] | null
  >(null);
  const [readOnly, setReadOnly] = useState(true);

  const { permissions, isLoading: isLoadingPermissions } = usePermissions();

  const session = useAuth();
  const legacyUrls = useLegacyUrls();
  // The attendee kiosks have no links back, so browsers open them in a new tab.
  const isInstalledApp = useIsInstalledApp();
  const kioskTarget = isInstalledApp ? undefined : "_blank";
  const formatter = useMemo(
    () =>
      new DateFormatter("en-US", {
        dateStyle: "full",
        timeStyle: "full",
        timeZone: "America/Chicago",
      }),
    [],
  );

  useEffect(() => {
    if (permissions.user?.data) {
      if (permissions.user.data.superAdmin) {
        setReadOnly(false);
      } else if (convention) {
        if (
          permissions.organizations.data?.filter(
            (d) =>
              d.organizationId == convention.organizationId && d.admin === true,
          ).length > 0
        ) {
          setReadOnly(false);
        } else {
          if (
            (permissions.conventions.data?.filter(
              (d) => d.conventionId == convention.id && d.admin === true,
            ).length ?? 0) > 0
          ) {
            setReadOnly(false);
          } else {
            setReadOnly(true);
          }
        }
      } else {
        setReadOnly(true);
      }
    } else {
      setReadOnly(true);
    }
  }, [
    permissions.user?.data,
    permissions.organizations?.data,
    permissions.conventions?.data,
    convention,
  ]);

  // Convention admins can edit the convention, but collections belong to the
  // organization, so only its admins can change or attach them.
  const canManageCollections =
    permissions.user?.data?.superAdmin === true ||
    (permissions.organizations?.data?.some(
      (d) =>
        d.organizationId == convention?.organizationId && d.admin === true,
    ) ??
      false);

  useEffect(() => {
    if (convention && canManageCollections) {
      frontendFetch(
        "GET",
        "/org/" + convention.organizationId + "/collections",
        null,
        session?.data?.token,
      )
        .then((res) => res.json())
        .then((data) => {
          if (!Array.isArray(data)) return;
          setCollections(data);
        })
        .catch(() => {});
    }
  }, [convention, session?.data?.token, canManageCollections]);

  useEffect(() => {
    if (collections) {
      setFilteredCollections(
        collections?.filter(
          (c) =>
            convention?.collections.find((c2) => c2.collectionId == c.id) ===
            undefined,
        ),
      );
    }
  }, [collections, convention]);

  const onModalClose = () => {
    // The select starts empty each time it opens, so forget the last choice.
    setCollectionIdToAttach(null);
    mutate();
  };

  const onSave = () => {
    if (collectionIdToAttach === null) return;

    frontendFetch(
      "POST",
      "/con/" + id + "/conventionCollection/" + collectionIdToAttach,
      {},
      session?.data?.token,
    )
      .then((res) => {
        if (!res.ok) {
          toastSaveError(res);
          return undefined;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        onClose();
      })
      .catch(() => {
        toastNetworkError();
      });
  };

  const disclosure = useDisclosure({
    onClose: onModalClose,
  });
  const { isOpen, onOpen, onClose } = disclosure;

  const createCollectionDisclosure = useDisclosure({
    onClose: onModalClose,
  });

  const {
    isOpen: isOpenCreate,
    onOpen: onOpenCreate,
    onClose: onCloseCreate,
  } = createCollectionDisclosure;

  const importCollectionDisclosure = useDisclosure({
    onClose: onModalClose,
  });

  const {
    isOpen: isOpenImport,
    onOpen: onOpenImport,
    onClose: onCloseImport,
  } = importCollectionDisclosure;

  const editDisclosure = useDisclosure({
    onClose: () => {
      onModalClose();
      onEditClose?.();
    },
  });

  const {
    isOpen: isOpenEdit,
    onOpen: onOpenEdit,
    onClose: onCloseEdit,
  } = editDisclosure;

  if (isLoading || isLoadingPermissions) return <div>Loading...</div>;
  if (!convention) return <div>Loading...</div>;

  // Mirrors the backend's LibrarianGuard. Admins are covered by readOnly.
  const canUseLibrary =
    !readOnly ||
    permissions.conventions.data.some(
      (d) => d.conventionId === convention.id && d.librarian,
    ) ||
    permissions.organizations.data.some(
      (d) => d.organizationId === convention.organizationId && d.librarian,
    );

  // Mirrors the backend's ConventionKioskGuard.
  const canUsePlayAndWinKiosk =
    !readOnly ||
    permissions.conventions.data.some(
      (d) => d.conventionId === convention.id && d.kiosk,
    ) ||
    permissions.organizations.data.some(
      (d) => d.organizationId === convention.organizationId && d.kiosk,
    );

  return (
    <div className="relative flex flex-col sm:flex-row my-5 sm:mx-5">
      <div className="flex-1">
        <div className="text-gwgreen" hidden={hideTitle && hideSubtitle}>
          <h1 hidden={hideTitle}>{convention.name}</h1>
          <h2 className="mb-8 text-gwlightblue" hidden={hideSubtitle}>
            {convention.theme}
          </h2>
        </div>

        <div className="flex gap-2 mb-8 items-center pointer-coarse:flex-wrap pointer-coarse:gap-x-4">
          <div>
            {readOnly ? (
              null
            ) : (
              <div className="flex gap-2 items-center pointer-coarse:flex-wrap pointer-coarse:gap-x-4">
                <div className="flex gap-2 items-center pointer-coarse:flex-wrap pointer-coarse:gap-x-4">
                  <SimpleTooltip
                    content={"Edit " + convention.name}
                    delay={1000}
                    classNames={{
                      content: "max-w-[125px] text-center",
                    }}
                    ariaLabel={"Edit " + convention.name}
                    triggerClassName="inline-block appearance-none border-0 bg-transparent p-0 hover:cursor-pointer"
                    label="Edit"
                    onPress={onOpenEdit}
                  >
                    <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                      <span className="text-white hover:text-gwgreen">
                        <FaEdit aria-hidden="true" className="h-8 w-auto" />
                      </span>
                    </span>
                  </SimpleTooltip>

                  <SimpleTooltip
                    content={"Attendees"}
                    showArrow={true}
                    color="success"
                    delay={1000}
                    classNames={{
                      content: "max-w-[125px] text-center",
                    }}
                  >
                    <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                      <Link
                        aria-label="Attendees"
                        className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                        href={`/dashboard/organization/${String(convention.organizationId)}/convention/${String(convention.id)}/attendees`}
                      >
                        <FaRegIdBadge
                          aria-hidden="true"
                          className="h-8 w-auto"
                        />
                        <TouchLabel>Attendees</TouchLabel>
                      </Link>
                    </span>
                  </SimpleTooltip>

                  <SimpleTooltip
                    content={"User Permissions"}
                    showArrow={true}
                    color="success"
                    delay={1000}
                    classNames={{
                      content: "max-w-[125px] text-center",
                    }}
                  >
                    <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                      <Link
                        aria-label="User Permissions"
                        className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                        href={`/dashboard/organization/${String(convention.organizationId)}/convention/${String(convention.id)}/users`}
                      >
                        <FaUsersCog aria-hidden="true" className="h-8 w-auto" />
                        <TouchLabel>User Permissions</TouchLabel>
                      </Link>
                    </span>
                  </SimpleTooltip>
                </div>
              </div>
            )}
          </div>

          {!readOnly && <div className={dividerClass} />}

          {readOnly ? (
            null
          ) : (
            <SimpleTooltip
              content={"Attendee Checkin Kiosk"}
              showArrow={true}
              color="success"
              delay={1000}
              classNames={{
                content: "max-w-[125px] text-center",
              }}
            >
              <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                <Link
                  target={kioskTarget}
                  aria-label="Attendee Checkin Kiosk"
                  className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                  href={`/checkin?con=${String(convention.id)}`}
                >
                  <FaClipboardCheck
                    aria-hidden="true"
                    className="h-8 w-auto"
                  />
                  <TouchLabel>Attendee Checkin Kiosk</TouchLabel>
                </Link>
              </span>
            </SimpleTooltip>
          )}

          {canUseLibrary && (
            <SimpleTooltip
              content={"Librarian Kiosk"}
              showArrow={true}
              color="success"
              delay={1000}
              classNames={{
                content: "max-w-[125px] text-center",
              }}
            >
              <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                <Link
                  aria-label="Librarian Kiosk"
                  className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                  href={`/dashboard/convention/${String(convention.id)}/librarian`}
                >
                  <TbShoppingCartCode aria-hidden="true" className="h-8 w-auto" />
                  <TouchLabel>Librarian Kiosk</TouchLabel>
                </Link>
              </span>
            </SimpleTooltip>
          )}

          {canUsePlayAndWinKiosk && (
            <SimpleTooltip
              content={"Play and Win Kiosk"}
              showArrow={true}
              color="success"
              delay={1000}
              classNames={{
                content: "max-w-[125px] text-center",
              }}
            >
              <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                <Link
                  target={kioskTarget}
                  aria-label={`Play and Win Kiosk${isInstalledApp ? "" : " (opens in new tab)"}`}
                  className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                  href={`/dashboard/convention/${String(convention.id)}/playandwin`}
                >
                  <GiMeeple aria-hidden="true" className="h-8 w-auto" />
                  <TouchLabel>Play and Win Kiosk</TouchLabel>
                </Link>
              </span>
            </SimpleTooltip>
          )}

          {canUseLibrary && <div className={dividerClass} />}

          {readOnly ? (
            null
          ) : (
            <SimpleTooltip
              content={"Legacy Board Game Admin Frontend"}
              showArrow={true}
              color="success"
              delay={1000}
              classNames={{
                content: "max-w-[125px] text-center",
              }}
            >
              <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                <Link
                  target="_blank"
                  aria-label="Legacy Board Game Admin Frontend (opens in new tab)"
                  className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                  href={`${legacyUrls.adminUrl}/org/${String(convention.organizationId)}/con/${String(convention.id)}`}
                >
                  <MdAdminPanelSettings
                    aria-hidden="true"
                    className="h-8 w-auto"
                  />
                  <TouchLabel>Board Game Admin</TouchLabel>
                </Link>
              </span>
            </SimpleTooltip>
          )}

          {canUseLibrary && (
            <SimpleTooltip
              content={"Legacy Librarian Frontend"}
              showArrow={true}
              color="success"
              delay={1000}
              classNames={{
                content: "max-w-[125px] text-center",
              }}
            >
              <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                <Link
                  target="_blank"
                  aria-label="Legacy Librarian Frontend (opens in new tab)"
                  className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                  href={`${legacyUrls.librarianUrl}/org/${String(convention.organizationId)}/con/${String(convention.id)}`}
                >
                  <MdOutlineShoppingCartCheckout
                    aria-hidden="true"
                    className="h-8 w-auto"
                  />
                  <TouchLabel>Legacy Librarian</TouchLabel>
                </Link>
              </span>
            </SimpleTooltip>
          )}

          {readOnly ? (
            null
          ) : (
            <SimpleTooltip
              content={"Legacy Play Prize Entry Frontend"}
              showArrow={true}
              color="success"
              delay={1000}
              classNames={{
                content: "max-w-[125px] text-center",
              }}
            >
              <span className="text-3xl inline-flex items-center hover:cursor-pointer">
                <Link
                  target="_blank"
                  aria-label="Legacy Play Prize Entry Frontend (opens in new tab)"
                  className={`text-white hover:text-gwgreen ${touchTargetClass}`}
                  href={`${legacyUrls.playPrizeEntryUrl}/org/${String(convention.organizationId)}/con/${String(convention.id)}`}
                >
                  <FaTrophy aria-hidden="true" className="h-8 w-auto" />
                  <TouchLabel>Play Prize Entry</TouchLabel>
                </Link>
              </span>
            </SimpleTooltip>
          )}
        </div>

        <p hidden={!convention.type}>
          <b className="text-gwlightblue">Convention Type: </b>
          {convention.type?.name}
        </p>
        <p>
          <b className="text-gwlightblue">Start Date: </b>
          {formatter.format(new Date(convention.startDate))}
        </p>
        <p className="mb-8">
          <b className="text-gwlightblue">End Date: </b>
          {formatter.format(new Date(convention.endDate))}
        </p>

        <h3 className="flex pointer-coarse:flex-wrap pointer-coarse:items-center">
          <span className="text-gwlightblue">
            <b>Collections:</b>
          </span>{" "}
          {canManageCollections && (
            <div className="flex pointer-coarse:flex-wrap pointer-coarse:gap-x-2">
              <SimpleTooltip
                content="Create Collection"
                delay={1000}
                ariaLabel="Create Collection"
                triggerClassName="ml-2 hover:cursor-pointer hover:text-gwgreen"
                label="Create"
                onPress={onOpenCreate}
              >
                <IoMdAddCircle aria-hidden="true" />
              </SimpleTooltip>
              <SimpleTooltip
                content="Import Collection"
                delay={1000}
                ariaLabel="Import Collection"
                triggerClassName="ml-2 hover:cursor-pointer hover:text-gwgreen"
                label="Import"
                onPress={onOpenImport}
              >
                <TbPackageImport aria-hidden="true" />
              </SimpleTooltip>
              <SimpleTooltip
                content="Attach Collection"
                delay={1000}
                ariaLabel="Attach Collection"
                triggerClassName="ml-2 hover:cursor-pointer hover:text-gwgreen"
                label="Attach"
                onPress={onOpen}
              >
                <GrAttachment aria-hidden="true" />
              </SimpleTooltip>
            </div>
          )}
        </h3>
        {canManageCollections && isOpen && (
          <Modal state={disclosure}>
            {/* hidden trigger so HeroUI DialogTrigger has a pressable child; see game-modal.tsx */}
            <Modal.Trigger tabIndex={-1} />
            <Modal.Backdrop>
              <Modal.Container scroll="outside">
                <Modal.Dialog>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onSave();
                    }}
                  >
                    <Modal.Header>
                      <Modal.Heading>Attach Collection</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body>
                      <SimpleSelect
                        name="collectionSelect"
                        label="Collection to Attach"
                        placeholder="Select a collection"
                        onSelectionChange={(key) => {
                          setCollectionIdToAttach(
                            key != null ? Number(key) : null
                          );
                        }}
                      >
                        {(filteredCollections ?? []).map((collection) => (
                          <SimpleSelectItem
                            key={collection.id}
                            id={String(collection.id)}
                            textValue={collection.name}
                          />
                        ))}
                      </SimpleSelect>
                    </Modal.Body>
                    <Modal.Footer>
                      <Button
                        variant="primary"
                        type="submit"
                        isDisabled={collectionIdToAttach === null}
                      >
                        Attach
                      </Button>
                      <Button variant="secondary" onPress={onClose}>
                        Cancel
                      </Button>
                    </Modal.Footer>
                  </form>
                </Modal.Dialog>
              </Modal.Container>
            </Modal.Backdrop>
          </Modal>
        )}
        <div className="flex flex-wrap sm:mr-8">
          {convention.collections.map((c) => {
            return (
              <div key={c.collection.id} className="w-full sm:w-auto">
                <CollectionCard
                  collectionIn={c.collection}
                  conventionId={convention.id}
                  onDeleted={onClose}
                  readOnly={!canManageCollections}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Only render modals while open. ConventionInfo lives inside an Accordion
          panel, which keeps collapsed content in the DOM but display:none — and a
          modal's (DialogTrigger) hidden trigger can't be focusable while hidden,
          which spams react-aria warnings. Gating on isOpen means closed/collapsed
          panels render no modal at all. */}
      {isOpenEdit && (
        <ConventionModal
          conventionIn={convention}
          conventionId={id}
          organizationId={convention.organizationId}
          disclosure={editDisclosure}
        />
      )}
      {isOpenCreate && (
        <CollectionModal
          disclosure={createCollectionDisclosure}
          conventionId={convention.id}
          organizationId={convention.organizationId}
        />
      )}
      {isOpenImport && (
        <CollectionModal
          disclosure={importCollectionDisclosure}
          conventionId={convention.id}
          organizationId={convention.organizationId}
          importFile={true}
        />
      )}
    </div>
  );
}
