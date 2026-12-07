"use client";

import React from "react";
import { GiArchiveRegister } from "react-icons/gi";
import { loginUrl } from "./login-url";

export function SignUp({ returnTo = "/dashboard" }: { returnTo?: string }) {
  return (
    <button
      onClick={() => {
        window.location.href = loginUrl(returnTo, { signup: true });
      }}
      className="hover:text-gwgreen ml-12"
    >
      <span className="text-4xl">
        <GiArchiveRegister aria-hidden="true" className="inline-block" /> Register
      </span>
    </button>
  );
}
