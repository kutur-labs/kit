// Where an action leaves the focus: a watch from its start to its end that keeps what had the focus
// last, and what the wait for the page to rest read of it.

import type { Box } from "./pixels.ts";

import { focusLost, type GeometryFinding } from "../geometry.ts";
import { located, unshadowed } from "./dom.ts";
import {
  activeModal,
  innermost,
  isFocusDrawn,
  isInert,
  matches,
  partsOf,
  partsToShow,
  rectOf,
  reporting,
  restOf,
} from "./sight.ts";

// Not `focusin`: it comes after `focus`, and an element that a handler of `focus` has removed fires
// none that reaches the window.
const events = ["focus", "keydown"] as const;

// A visually hidden field is a pixel wide, and where it is says nothing of the mark drawn for it.
const isMoreThanPixel = ({ left, top, right, bottom }: Box) => right - left > 1 && bottom - top > 1;

// What an element is now, which need not be why it lost the focus. In one of several open modal
// dialogs it is not called inert for another: nothing tells which of them is on top.
const standingOf = (node: Element) => {
  if (!unshadowed(node).isConnected) return "is no longer on the page";

  if (matches(node, ":disabled")) return "is disabled";

  if (isInert(node, activeModal(node))) return "is inert";

  return isFocusDrawn(node) ? "is still on the page" : "is not drawn";
};

// What a finding says of a focus on no drawn element, by the one that had it last.
const lostTo = (focus: Element | null, last: Element) => {
  if (focus === null)
    return `nothing after the action. This element was last seen with it and ${standingOf(last)}`;

  return isFocusDrawn(focus) ? null : "this element, which is not drawn, after the action";
};

export const watchFocus = () => {
  let held: { readonly node: Element; readonly at: string } | undefined;

  // Described while it has the focus: one that is removed cannot be located later. A move inside
  // one shadow root fires no `focus` out here: the next key or reading tells of it.
  const note = () => {
    const node = innermost();

    if (node) held = { node, at: located(node) };
  };

  const holder = () => {
    if (!held)
      throw new Error(
        "The check saw no focused element during the action. Clicking a button can leave nothing focused in WebKit. Press a key on a focused element.",
      );

    return held;
  };

  note();

  for (const name of events) addEventListener(name, note, true);

  const cancel = () => {
    for (const name of events) removeEventListener(name, note, true);
  };

  // The findings name an element as it was when it took the focus or heard a key.
  const read = () =>
    restOf("the action", {
      select: () => {
        const focus = innermost();

        if (focus !== null && focus !== held?.node) note();
        const { node, at } = holder();

        const isAsked =
          focus !== null && partsOf(focus).some((part) => isMoreThanPixel(rectOf(part)));

        return {
          facts: { at, lost: lostTo(focus, node) },
          parts: isAsked ? partsToShow(focus) : [],
          settling: focus === null ? [] : [focus],
        };
      },
      judge: ({ facts: { at, lost }, parts }, shown) => {
        const found = (_tag: GeometryFinding["_tag"], where: string) =>
          reporting([
            {
              _tag,
              at,
              property: `${focusLost} ${where}`,
              expected: 1,
              actual: 0,
              state: "keyboard",
            },
          ]);

        if (lost !== null) return found("KeyboardNavigation", lost);

        // Where no part is asked for, a visually hidden field has the focus.
        return parts.length > 0 && shown.length === 0
          ? found(
              "FocusObscured",
              "this element, no part of which shows in the window, after the action",
            )
          : reporting([]);
      },
    });

  const finish = async () => {
    try {
      note();
      // Before the wait: what takes the focus from here on did not have it during the action.
      holder();

      return await read();
    } finally {
      cancel();
    }
  };

  return { cancel, finish };
};
