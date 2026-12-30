// Classes for the dates on a checkout, shared by the checkout card and the play
// entry form. On a phone the dates don't fit beside their labels, so each goes
// under its label. This keys on the column's own width (a container query), not
// the screen's, because the sidebar's width varies: the element around the list
// needs "@container".
export const detailsClass =
  "grid gap-x-3 mt-2 @2xs:grid-cols-[auto_1fr] @2xs:gap-y-1";
// Stacked, the smaller, lighter label tells it apart from its value.
export const labelClass =
  "text-sm text-gwlightblue @2xs:text-base @2xs:text-inherit";
export const valueClass = "mb-1 @2xs:mb-0";
