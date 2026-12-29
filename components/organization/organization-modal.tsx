"use client";
import frontendFetch from "@/utilities/frontendFetch";
import {
  toastCreateOrganizationError,
  toastNetworkError,
} from "@/utilities/toastFetchError";
import { Button, Modal } from "@heroui/react";
import { SimpleTextField } from "@/components/ui/simple-field";
import { useAuth } from "@/utilities/swr/useAuth";
import React, { useState } from "react";
import { useDisclosure } from "@/utilities/useDisclosure";

interface OrganizationModalProps {
  disclosure: ReturnType<typeof useDisclosure>;
  onCreated: () => void;
}

/** Creates an organization. Mount it only while open, so it starts out blank. */
export default function OrganizationModal(props: OrganizationModalProps) {
  const { disclosure, onCreated } = props;

  const [name, setName] = useState("");
  const [isSaving, setSaving] = useState(false);

  const session = useAuth();

  const { onClose } = disclosure;
  const trimmedName = name.trim();

  const onSave = () => {
    if (!trimmedName || isSaving) return;

    setSaving(true);
    frontendFetch("POST", "/org", { name: trimmedName }, session?.data?.token)
      .then(async (res) => {
        if (!res.ok) {
          await toastCreateOrganizationError(res);
          return;
        }
        onCreated();
        onClose();
      })
      .catch(() => {
        toastNetworkError();
      })
      .finally(() => setSaving(false));
  };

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
              <Modal.Header>
                <Modal.Heading>Create Organization</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <SimpleTextField label="Name" value={name} onChange={setName} />
              </Modal.Body>
              <Modal.Footer>
                <Button
                  variant="primary"
                  type="submit"
                  isDisabled={!trimmedName || isSaving}
                >
                  Save
                </Button>
                <Button variant="secondary" onPress={onClose}>
                  Close
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
