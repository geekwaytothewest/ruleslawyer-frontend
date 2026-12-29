import { auth0 } from "@/lib/auth0";
import CreateOrganization from "@/components/organization/create-organization";
import backendFetch from "@/utilities/backendFetch";
import { OrganizationPermissionWithOrg } from "@/types/models";
import Link from "next/link";
import React from "react";

export default async function Organizations() {
  const session = await auth0.getSession();
  let orgs: OrganizationPermissionWithOrg[] = [];

  if (session?.user) {
    // "me" is the signed-in user (see the badges page).
    const respPerm = await backendFetch("GET", "/userOrgPerm/me");
    orgs = await respPerm.json();
    orgs.sort((a, b) => a.organization.name.localeCompare(b.organization.name));
  }

  return (
    <div>
      {orgs.map((o) => {
        return <div key={String(o.organizationId)}><Link href={`/dashboard/organization/${String(o.organizationId)}`} className="hover:text-gwgreen">{o.organization.name}</Link></div>;
      })}
      <CreateOrganization />
    </div>
  );
}
