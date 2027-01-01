"use client";
import PlayAndWinKiosk from "@/components/playandwin/playandwin-kiosk";
import React, { use } from "react";

type Params = Promise<{ conId: string }>;

export default function PlayAndWinView(props: { params: Params }) {
  const params = use(props.params);

  return <PlayAndWinKiosk conventionId={Number(params.conId)} />;
}
