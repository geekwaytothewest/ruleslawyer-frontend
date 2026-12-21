"use client";
import React from "react";
import { FaRegIdBadge } from "react-icons/fa6";
import { AttendeeWithConvention } from "@/types/models";

interface BadgeCardProps {
  badge: AttendeeWithConvention;
}

// One of the signed-in user's own badges: the attendee card's layout, with the
// convention the badge is for. Read-only, so none of the admin actions.
function BadgeCard({ badge }: BadgeCardProps) {
  return (
    <article
      aria-label={`${badge.convention.name} badge #${badge.badgeNumber}`}
      className="flex items-center border-2 border-gwblue min-h-40 bg-gwdarkblue w-full sm:w-100"
    >
      <div className="flex-col p-3 w-24">
        <FaRegIdBadge size={64} aria-hidden="true" />
      </div>
      <div className="flex-col pr-3 py-3 w-full">
        <div className="text-sm font-bold text-gwlightblue">
          {badge.convention.name}
        </div>
        <div className="font-bold">#{badge.badgeNumber}</div>
        <div>{badge.badgeName}</div>
        {badge.pronouns ? (
          <div className="text-sm pt-3 text-slate-300">
            {badge.pronouns.pronouns}
          </div>
        ) : null}
        {badge.email ? (
          <div className="text-sm pt-3 text-slate-300">{badge.email}</div>
        ) : null}
      </div>
    </article>
  );
}

export default React.memo(BadgeCard);
