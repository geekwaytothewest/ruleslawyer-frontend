"use client";
import { FloatingActions } from "@/components/ui/floating-actions";
import usePermissions from "@/utilities/swr/usePermissions";
import { useDisclosure } from "@/utilities/useDisclosure";
import { useRouter } from "next/navigation";
import { IoMdAddCircle } from "react-icons/io";
import { useSWRConfig } from "swr";
import OrganizationModal from "./organization-modal";

/** The organizations page's create button. Only super admins may create one. */
export default function CreateOrganization() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { permissions } = usePermissions();
  const disclosure = useDisclosure();

  if (!permissions.user?.data?.superAdmin) return null;

  const onCreated = () => {
    // The list is rendered on the server; the sidebar reads the permissions.
    router.refresh();
    mutate((key) => Array.isArray(key) && key[1] === "/permissions/me");
  };

  return (
    <>
      <FloatingActions
        actions={[
          {
            label: "Create Organization",
            icon: <IoMdAddCircle aria-hidden="true" />,
            onPress: disclosure.onOpen,
          },
        ]}
      />
      {disclosure.isOpen && (
        <OrganizationModal disclosure={disclosure} onCreated={onCreated} />
      )}
    </>
  );
}
