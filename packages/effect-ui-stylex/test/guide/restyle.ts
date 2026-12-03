// Restyling: a one-off, a value known at runtime, a variant of the app's own, and a button's look
// on a link.

import type { Html } from "effect/ui/html";

import { Button, buttonStyles, type ButtonOptions } from "@kutur-kit/effect-ui-stylex/button";
import { color } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  // A one-off replaces properties of the element it is passed to.
  wide: { inlineSize: "100%" },
  // A value known only at runtime: StyleX sets it as a custom property on the element.
  faded: (share: number) => ({ opacity: share }),
  // Over the ghost variant: the label alone, in the accent, underlined under the pointer.
  link: {
    minInlineSize: 0,
    minBlockSize: 0,
    paddingInline: 0,
    backgroundColor: "transparent",
    color: color.ring,
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, "@media (hover: hover)": "underline" },
    },
  },
});

/** The app's own button: the library's, with one more look. A function, as the library's is. */
export const LinkButton = <Msg, R = never>(h: Html.H<Msg>, options: ButtonOptions<Msg, R> = {}) =>
  Button(h, { ...options, variant: "ghost", style: [s.link, options.style] });

export const Footer = <Msg>(
  h: Html.H<Msg>,
  synced: number,
  on: Readonly<{ saved: Msg; signedOut: Msg }>,
) =>
  h.div.children(
    Button(h, { variant: "solid", style: s.wide, onPress: on.saved }).children("Save changes"),
    Button(h, { style: s.faded(synced) }).children("Syncing"),
    LinkButton(h, { onPress: on.signedOut }).children("Sign out"),
    // The styles are a value, so an element that is no `Button` takes them.
    h.a
      .attrs({ href: "/docs", ...stylex.attrs(buttonStyles({ variant: "ghost", size: "sm" })) })
      .children("Docs"),
  );
