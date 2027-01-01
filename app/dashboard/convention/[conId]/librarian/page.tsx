"use client";
import LibrarianDesk from "@/components/librarian/librarian-desk";
import React, { use } from "react";

type Params = Promise<{ conId: string }>;

export default function LibrarianView(props: { params: Params }) {
  const params = use(props.params);

  return <LibrarianDesk conventionId={Number(params.conId)} />;
}
