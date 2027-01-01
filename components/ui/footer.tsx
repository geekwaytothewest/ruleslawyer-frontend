"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isAttendeeKiosk } from "@/utilities/kiosk";

/** The footer on every page. On the attendee kiosks it reads the same, without links. */
export default function Footer() {
  const isKiosk = isAttendeeKiosk(usePathname());

  const external = (href: string, children: ReactNode, className?: string) =>
    isKiosk ? (
      children
    ) : (
      <a href={href} target="_blank" className={className}>
        {children}
      </a>
    );

  return (
    <footer className="justify-center gap-3 text-center text-sm text-gray-500 py-4">
      <div>
        &copy; {new Date().getFullYear()} {external("https://geekway.com", "Geekway to the West", "underline")} and {external("https://ruleslawyer.net", "The Rules Lawyer", "underline")}. All rights reserved.
      </div>
      <div>
        {isKiosk ? "Privacy Policy" : <Link href="/privacy" className="underline">Privacy Policy</Link>}
      </div>
      <div className="text-center">
        {external(
          "https://boardgamegeek.com",
          <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/poweredbybgg.png`} alt="Powered by BGG" className="h-10 inline-block" />
        )}
      </div>
    </footer>
  );
}
