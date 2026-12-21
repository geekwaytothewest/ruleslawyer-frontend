"use client";
import { ComboBox, Input, Label, ListBox, Select } from "@heroui/react";
import type { ReactNode } from "react";
// react-aria's Key (string | number) — narrower than React's Key, which also
// includes bigint | symbol and is rejected by Select/ListBox.
import type { Key } from "react-aria-components";

// HeroUI v3 replaced the v2 `<Select><SelectItem/></Select>` with a verbose
// compound (Trigger/Value/Indicator/Popover + a ListBox of items) and switched
// single-select from `selectedKeys: Set` + `onSelectionChange(keys)` to
// `selectedKey: Key` + `onSelectionChange(key)`. These wrappers preserve concise
// call sites. Use <SimpleSelectItem id=...> for each option.
export function SimpleSelect({
  label,
  "aria-label": ariaLabel,
  placeholder,
  name,
  selectedKey,
  onSelectionChange,
  isDisabled,
  className,
  children,
}: {
  label?: ReactNode;
  "aria-label"?: string;
  placeholder?: string;
  name?: string;
  selectedKey?: Key | null;
  onSelectionChange?: (key: Key | null) => void;
  isDisabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Select
      aria-label={ariaLabel}
      placeholder={placeholder}
      name={name}
      selectedKey={selectedKey}
      onSelectionChange={onSelectionChange}
      isDisabled={isDisabled}
      className={className}
    >
      {label ? <Label>{label}</Label> : null}
      <Select.Trigger className={"bg-gwdarkgreen"}>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox className={"bg-gwdarkgreen"}>{children}</ListBox>
      </Select.Popover>
    </Select>
  );
}

// Server-driven autocomplete (items are already filtered by the backend, so we
// pass a no-op filter: react-aria's default `contains` filter would hide server
// matches that don't contain the typed text verbatim, e.g. "doe jane" for
// "Jane Doe", and always-present rows such as "--- NEW GAME ---"). `inputValue`
// /`onInputChange` drive the search text; `selectedKey`/`onSelectionChange` the
// chosen item. Children are <SimpleSelectItem> (ListBox.Item) elements.
// Pass `emptyState` when the list can be empty while typing (results arrive
// after a search): the menu then opens anyway and shows it, since react-aria
// won't open an empty menu, nor open one later when results arrive.
export function SimpleAutocomplete({
  label,
  placeholder,
  name,
  inputValue,
  onInputChange,
  selectedKey,
  onSelectionChange,
  isDisabled,
  isRequired,
  emptyState,
  children,
  className
}: {
  label?: ReactNode;
  placeholder?: string;
  name?: string;
  inputValue?: string;
  onInputChange?: (value: string) => void;
  selectedKey?: Key | null;
  onSelectionChange?: (key: Key | null) => void;
  isDisabled?: boolean;
  isRequired?: boolean;
  emptyState?: ReactNode;
  children: ReactNode;
  className: string;
}) {
  return (
    <ComboBox
      name={name}
      defaultFilter={() => true}
      inputValue={inputValue}
      onInputChange={onInputChange}
      selectedKey={selectedKey}
      onSelectionChange={onSelectionChange}
      isDisabled={isDisabled}
      isRequired={isRequired}
      allowsEmptyCollection={emptyState !== undefined}
      className={className}
    >
      {label ? <Label>{label}</Label> : null}
      <ComboBox.InputGroup>
        <Input className={"bg-gwdarkgreen"} placeholder={placeholder} />
        <ComboBox.Trigger />
      </ComboBox.InputGroup>
      <ComboBox.Popover>
        <ListBox
          className={"bg-gwdarkgreen"}
          renderEmptyState={
            emptyState !== undefined
              ? () => <div className="p-2 text-sm text-slate-300">{emptyState}</div>
              : undefined
          }
        >
          {children}
        </ListBox>
      </ComboBox.Popover>
    </ComboBox>
  );
}

export function SimpleSelectItem({
  id,
  textValue,
  children,
}: {
  id: Key;
  textValue: string;
  children?: ReactNode;
}) {
  // react-aria requires a non-empty textValue for type-to-select a11y; the
  // <ItemIndicator/> sibling makes the children "non-plain text", so it can't
  // be inferred. Fall back to string children, then the id, so a row with a
  // blank label never trips the warning (and stays keyboard-navigable).
  const resolvedTextValue =
    textValue || (typeof children === "string" ? children : String(id));
  return (
    <ListBox.Item id={id} textValue={resolvedTextValue}>
      {children ?? textValue}
      <ListBox.ItemIndicator />
    </ListBox.Item>
  );
}
