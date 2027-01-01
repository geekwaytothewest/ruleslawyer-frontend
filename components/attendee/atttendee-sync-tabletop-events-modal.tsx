"use client";
import frontendFetch from "@/utilities/frontendFetch";
import {
  toastNetworkError,
  toastSaveError,
  toastSyncAttendeeError,
} from "@/utilities/toastFetchError";
import {
  Button,
  Modal,
} from "@heroui/react";
import { useAuth } from "@/utilities/swr/useAuth";
import React, { useState } from "react";
import { useDisclosure } from "@/utilities/useDisclosure";
import { SimpleTextField } from "../ui/simple-field";
import { Attendee } from "@/types/models";

interface AttendeeSyncTabletopEventsUpdate {
  conventionId: string;
}

interface AttendeeSyncTabletopEventsModalProps {
  disclosure: ReturnType<typeof useDisclosure>;
  onSaved?: (updated: AttendeeSyncTabletopEventsUpdate) => void;
  conventionId?: number;
  /** Sync only this attendee, rather than the whole convention. */
  attendee?: Attendee;
}

export default function AttendeeSyncTabletopEventsModal(props: AttendeeSyncTabletopEventsModalProps) {
  const {
    disclosure,
    conventionId,
    attendee,
  } = props;

  const [userName, setUserName] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [apiKey, setAPIKey] = useState<string>("");
  const [isSyncing, setSyncing] = useState(false);

  const session = useAuth();

  const { onClose } = disclosure;

  const onSave = () => {
    if (conventionId) {
      setSyncing(true);
      frontendFetch(
        "POST",
        attendee
          ? `/con/${conventionId}/attendee/${attendee.id}/syncTabletopEvents`
          : "/con/" + conventionId + "/syncTabletopEventsAttendees",
        {
          userName: userName,
          password: password,
          apiKey: apiKey,
        },
        session?.data?.token
      )
        .then((res) => {
          if (!res.ok) {
            // Only the single sync waits for a result, so only it has a reason.
            if (attendee) toastSyncAttendeeError(res);
            else toastSaveError(res);
            return;
          }
          onClose();
        })
        .catch(() => {
          toastNetworkError();
        })
        .finally(() => setSyncing(false));
    }
  };

  // Render nothing while closed so HeroUI Modal/DialogTrigger does not mount
  // a (hidden, thus non-focusable) trigger — e.g. inside collapsed Accordion panels.
  if (!disclosure.isOpen) return null;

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
                    {attendee
                      ? `Sync ${attendee.badgeName} with Tabletop Events`
                      : "Sync with Tabletop Events"}
                  </Modal.Heading>
                </Modal.Header>
               <Modal.Body>
                  {attendee ? (
                    <p className="mb-4">
                      This replaces their names, email, pronouns, badge number
                      and barcode with what&apos;s on Tabletop.Events, undoing
                      any changes made here.
                    </p>
                  ) : (
                    <p className="mb-4">
                      This replaces any changes made here to names, emails,
                      pronouns, badge numbers and barcodes, except for people
                      disconnected from Tabletop.Events. Transferred and
                      replaced badges already are.
                    </p>
                  )}
                  <SimpleTextField
                    label="User Name"
                    onChange={setUserName}
                    value={userName}
                  />
                  <SimpleTextField
                    label="Password"
                    type="password"
                    onChange={setPassword}
                    value={password}
                  />
                  <SimpleTextField
                    label="API Key"
                    type="password"
                    onChange={setAPIKey}
                    value={apiKey}
                  />
                </Modal.Body>
                <Modal.Footer>
                  <Button variant="primary" type="submit" isDisabled={isSyncing}>
                    Sync with TTE
                  </Button>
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
