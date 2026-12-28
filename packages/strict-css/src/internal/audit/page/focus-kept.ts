// Where an action leaves the focus: a watch from its start to its end that keeps what had the focus
// last, and one reading once the page rests.

import type { Box } from "./pixels.ts";

import { focusLost, type GeometryFinding } from "../geometry.ts";
import { located, unshadowed } from "./dom.ts";
import {
  innermost,
  isFocusDrawn,
  lineage,
  matches,
  outline,
  partsOf,
  partsShown,
  rectOf,
  restOf,
} from "./sight.ts";

const events = ["focusin", "keydown"] as const;

// A visually hidden field is a pixel wide, and where it is says nothing of the mark drawn for it.
const isMoreThanPixel = ({ left, top, right, bottom }: Box) => right - left > 1 && bottom - top > 1;

// What an element is now, which need not be why it lost the focus.
const standingOf = (node: Element) => {
  if (!unshadowed(node).isConnected) return "is no longer on the page";

  if (matches(node, ":disabled")) return "is disabled";

  if (lineage(node).some((holder) => matches(holder, "[inert]"))) return "is inert";

  return isFocusDrawn(node) ? "is still on the page" : "is not drawn";
};

export const watchFocus = () => {
  let held: { readonly node: Element; readonly at: string } | undefined;

  // Described while it has the focus: one that is removed cannot be located later. A move inside
  // one shadow root fires no `focusin` out here, and the next key tells of it.
  const note = () => {
    const node = innermost();

    if (node) held = { node, at: located(node) };
  };

  note();

  for (const name of events) addEventListener(name, note, true);

  const cancel = () => {
    for (const name of events) removeEventListener(name, note, true);
  };

  const read = async (): Promise<ReadonlyArray<GeometryFinding>> => {
    const found = (_tag: GeometryFinding["_tag"], at: string, property: string) => [
      { _tag, at, property, expected: 1, actual: 0, state: "keyboard" as const },
    ];

    const focus = innermost();

    if (focus === null)
      return held
        ? found(
            "KeyboardNavigation",
            held.at,
            `${focusLost} nothing after the action. This element was last seen with it and ${standingOf(held.node)}`,
          )
        : [];

    if (!isFocusDrawn(focus))
      return found(
        "KeyboardNavigation",
        located(focus),
        `${focusLost} this element, which is not drawn, after the action`,
      );

    if (
      partsOf(focus).some((part) => isMoreThanPixel(rectOf(part))) &&
      (await partsShown(focus)).length === 0
    )
      return found(
        "FocusObscured",
        located(focus),
        `${focusLost} this element, no part of which shows in the window, after the action`,
      );

    return [];
  };

  const reading = () => {
    const focus = innermost();

    return focus ? outline(focus) : [focus];
  };

  const finish = async () => {
    try {
      note();
      await restOf(reading, "the action", async () => (await read()).length === 0);

      if (!held)
        throw new Error(
          "Nothing had the focus during the action. Press a key on a focused element: WebKit does not focus a button that is clicked.",
        );

      return await read();
    } finally {
      cancel();
    }
  };

  return { cancel, finish };
};
