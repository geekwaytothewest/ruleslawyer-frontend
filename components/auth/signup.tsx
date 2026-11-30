"use client";

import React from "react";
import { GiArchiveRegister } from "react-icons/gi";

export function SignUp() {
  return (
    <button
      onClick={() => {
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
        const returnTo = encodeURIComponent(`${basePath}/dashboard`);
        window.location.href = `${basePath}/auth/login?screen_hint=signup&returnTo=${returnTo}`;
      }}
      className="hover:text-gwgreen ml-12"
    >
      <span className="text-5xl">
        <GiArchiveRegister aria-hidden="true" className="inline-block" /> Register
      </span>
    </button>
  );
}
