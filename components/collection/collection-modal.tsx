"use client";
import frontendFetch from "@/utilities/frontendFetch";
import { toastNetworkError, toastSaveError } from "@/utilities/toastFetchError";
import { Button, Modal, toast } from "@heroui/react";
import { SimpleTextField } from "@/components/ui/simple-field";
import { SimpleCheckbox } from "@/components/ui/simple-checkbox";
import { SimpleSelect, SimpleSelectItem } from "@/components/ui/simple-select";
import { SampleCsv } from "@/components/ui/sample-csv";
import { useAuth } from "@/utilities/swr/useAuth";
import React, { useEffect, useState } from "react";
import usePermissions from "@/utilities/swr/usePermissions";
import { useDisclosure } from "@/utilities/useDisclosure";
import { CollectionWithRelations, DrawType } from "@/types/models";
import { DRAW_TYPE_NAMES } from "@/utilities/constants";

interface CollectionModalProps {
  collectionIn?: CollectionWithRelations;
  collectionId?: number;
  organizationId?: number;
  disclosure: ReturnType<typeof useDisclosure>;
  conventionId?: number;
  importFile?: boolean;
  importCopiesOnly?: boolean;
}

export default function CollectionModal(props: CollectionModalProps) {
  const {
    collectionIn,
    collectionId,
    organizationId,
    disclosure,
    conventionId,
    importFile,
    importCopiesOnly,
  } = props;

  const [collection, setData] = useState<CollectionWithRelations | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [collectionName, setCollectionName] = useState("");
  const [allowWinning, setAllowWinning] = useState(false);
  const [prizeType, setPrizeType] = useState<DrawType | null>(null);
  const [importCSV, setImportCSV] = useState<File | null>(null);
  const [readOnly, setReadOnly] = useState(true);

  const { permissions, isLoading: isLoadingPermissions } = usePermissions();

  const session = useAuth();

  const { onClose } = disclosure;

  const handleImportCSV = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setImportCSV(event.target.files?.[0] ?? null);
  };

  const onSave = () => {
    // Import flows require a chosen file; bail before sending an empty upload.
    if (importFile && !importCSV) {
      toast("No file selected", {
        description: "Choose a CSV file to import before saving.",
        variant: "danger",
      });
      return;
    }

    if (collection && !importFile) {
      frontendFetch(
        "PUT",
        "/collection/" + collection.id,
        {
          name: collectionName,
          allowWinning: allowWinning,
          prizeType,
        },
        session?.data?.token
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
    } else if (importFile && !importCopiesOnly) {
      const formData = new FormData();

      formData.append("name", collectionName);
      formData.append("allowWinning", String(allowWinning));
      if (prizeType) formData.append("prizeType", prizeType);
      formData.append("importCSV", importCSV as File, "import.csv");

      frontendFetch(
        "POST",
        "/org/" + organizationId + "/col",
        formData,
        session?.data?.token,
        undefined,
        true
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
          if (conventionId) {
            frontendFetch(
              "POST",
              "/con/" +
                conventionId +
                "/conventionCollection/" +
                data.collectionId,
              null,
              session?.data?.token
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
          } else {
            onClose();
          }
        })
        .catch(() => {
          toastNetworkError();
        });
    } else if (importFile && importCopiesOnly) {
      const formData = new FormData();

      formData.append("importCSV", importCSV as File, "import.csv");

      frontendFetch(
        "PUT",
        "/collection/" + collectionId + "/importCopies",
        formData,
        session?.data?.token,
        undefined,
        true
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
    } else {
      frontendFetch(
        "POST",
        "/org/" + organizationId + "/collections",
        {
          name: collectionName,
          allowWinning: allowWinning,
          prizeType,
        },
        session?.data?.token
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
          if (conventionId) {
            frontendFetch(
              "POST",
              "/con/" + conventionId + "/conventionCollection/" + data.id,
              null,
              session?.data?.token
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
          } else {
            onClose();
          }
        })
        .catch(() => {
          toastNetworkError();
        });
    }
  };

  const onArchive = () => {
    if (collection) {
      if (confirm("Are you sure you want to archive this collection?")) {
        frontendFetch(
        "PUT",
        "/collection/" + collection.id + "/archive",
        null,
        session?.data?.token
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
      }
    }
  };

  useEffect(() => {
    if (collectionIn) {
      setData(collectionIn);

      setCollectionName(collectionIn.name);
      setAllowWinning(collectionIn.allowWinning);
      setPrizeType(collectionIn.prizeType ?? null);

      setLoading(false);
    } else if (collectionId) {
      frontendFetch(
        "GET",
        "/collection/" + collectionId,
        null,
        session?.data?.token
      )
        .then((res) => res.json())
        .then((data) => {
          setData(data);

          setCollectionName(data.name);
          setAllowWinning(data.allowWinning);
          setPrizeType(data.prizeType ?? null);

          setLoading(false);
        })
        .catch((err) => {});
    } else {
      setLoading(false);
    }
  }, [collectionId, collectionIn, session?.data?.token]);

  useEffect(() => {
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
          setReadOnly(true);
        }
      } else if (organizationId) {
        if (
          permissions.organizations.data?.filter(
            (d) =>
              d.organizationId == organizationId && d.admin === true
          ).length > 0
        ) {
          setReadOnly(false);
        } else {
          setReadOnly(true);
        }
      } else {
        setReadOnly(true);
      }
    } else {
      setReadOnly(true);
    }
  }, [permissions.user?.data, permissions.organizations?.data, permissions.conventions?.data, collection, organizationId]);

  // Render nothing while closed so HeroUI Modal/DialogTrigger does not mount
  // a (hidden, thus non-focusable) trigger — e.g. inside collapsed Accordion panels.
  if (!disclosure.isOpen) return null;
  if (isLoading || isLoadingPermissions) return <div></div>;

  return (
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
              <div>
                <Modal.Header>
                  <Modal.Heading>
                    {collection && !importCopiesOnly ? "Edit" : importFile ? "Import" : "Create"}{" "}
                    {!importCopiesOnly ? "Collection" : "Copies"}
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  {!importCopiesOnly ? (
                    <div>
                    <SimpleTextField
                        name="name"
                        isRequired
                        label="Name"
                        value={collectionName}
                        onChange={(value) => setCollectionName(value)}
                        isDisabled={readOnly}
                      />
                      <SimpleCheckbox
                        id="allow-winning"
                        isSelected={allowWinning}
                        onChange={(value) => setAllowWinning(value)}
                        isDisabled={readOnly}
                        label="Allow Winning"
                        aria-label="Allow Winning"
                      />
                      {/* A certified draw is final, and so is its type. */}
                      <SimpleSelect
                        label="Prize type"
                        selectedKey={prizeType ?? "NONE"}
                        onSelectionChange={(key) =>
                          setPrizeType(
                            key === null || key === "NONE"
                              ? null
                              : (key as DrawType)
                          )
                        }
                        isDisabled={readOnly || Boolean(collection?.draws?.length)}
                        className="mt-4"
                      >
                        <SimpleSelectItem id="NONE" textValue="Not set" />
                        {Object.entries(DRAW_TYPE_NAMES).map(([id, name]) => (
                          <SimpleSelectItem key={id} id={id} textValue={name} />
                        ))}
                      </SimpleSelect>
                      <br/>
                    </div>
                  ) : (
                    null
                  )}

                  {importFile ? (
                    <>
                      <SampleCsv
                        fileName="collection-import.csv"
                        columns={["game name", "copy barcode number", "max players"]}
                      />
                      <input
                        name="importFile"
                        type="file"
                        onChange={handleImportCSV}
                      />
                    </>
                  ) : (
                    null
                  )}
                </Modal.Body>
                <Modal.Footer>
                  {!importFile && !readOnly && collection ? (
                    <Button variant="danger" onPress={onArchive}>
                      Archive
                    </Button>
                  ) : (
                    null
                  )}
                  {readOnly && !collection?.archived ? (
                    null
                  ) : (
                    <Button variant="primary" type="submit">
                      {importFile ? "Import" : "Save"}
                    </Button>
                  )}
                  <Button variant="secondary" onPress={onClose}>
                    Close
                  </Button>
                </Modal.Footer>
              </div>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
