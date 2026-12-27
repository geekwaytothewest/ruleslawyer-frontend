"use client";
import { Dropdown } from "@heroui/react";
import { MdMoreVert } from "react-icons/md";
import type { ReactNode } from "react";
import { SimpleTooltip } from "./simple-tooltip";
import { TouchLabel } from "./touch-label";

export interface FloatingAction {
  label: string;
  icon: ReactNode;
  onPress: () => void;
}

const fabClass =
  "hover:text-gwgreen hover:cursor-pointer bg-gwdarkgreen rounded-full";
const touchPillClass = "items-center gap-2 px-5 py-3 text-3xl";

/**
 * A page's floating actions, listed top to bottom. With a mouse they are a
 * stack of round icon buttons with tooltips. On touch, a single action shows
 * its label, and several collapse into one "Actions" button with a labelled
 * menu. CSS picks the layout, so there is no hydration mismatch.
 */
export function FloatingActions({ actions }: { actions: FloatingAction[] }) {
  if (actions.length === 0) return null;

  const hasMenu = actions.length > 1;

  return (
    <>
      <div
        className={`fixed bottom-24 right-8 flex flex-col gap-2 ${
          hasMenu ? "pointer-coarse:hidden" : ""
        }`}
      >
        {actions.map((action) => (
          <SimpleTooltip
            key={action.label}
            content={action.label}
            delay={1000}
            ariaLabel={action.label}
            triggerClassName={`${fabClass} text-7xl p-2 pointer-coarse:flex pointer-coarse:items-center pointer-coarse:gap-2 pointer-coarse:px-5 pointer-coarse:py-3 pointer-coarse:text-3xl`}
            onPress={action.onPress}
          >
            {action.icon}
            {!hasMenu && (
              <TouchLabel className="text-base">{action.label}</TouchLabel>
            )}
          </SimpleTooltip>
        ))}
      </div>

      {hasMenu && (
        <div className="fixed bottom-24 right-8 hidden pointer-coarse:block">
          <Dropdown>
            <Dropdown.Trigger className={`${fabClass} flex ${touchPillClass}`}>
              <MdMoreVert aria-hidden="true" />
              <span className="text-base">Actions</span>
            </Dropdown.Trigger>
            <Dropdown.Popover placement="top end">
              <Dropdown.Menu aria-label="Actions">
                {actions.map((action) => (
                  <Dropdown.Item
                    key={action.label}
                    id={action.label}
                    textValue={action.label}
                    onAction={action.onPress}
                    className="min-h-11"
                  >
                    <span className="flex items-center gap-3 text-base">
                      <span className="text-2xl">{action.icon}</span>
                      {action.label}
                    </span>
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
      )}
    </>
  );
}
