"use client";

import React from "react";
import { VscSignIn } from "react-icons/vsc";
import { loginUrl } from "./login-url";

export function SignIn({ returnTo = "/dashboard" }: { returnTo?: string }) {
  return (
    <button
      onClick={() => {
        window.location.href = loginUrl(returnTo);
      }}
      className="hover:text-gwgreen"
    >
      <span className="text-4xl">
        <VscSignIn aria-hidden="true" className="inline-block" /> Sign In
      </span>
    </button>
  );
}
