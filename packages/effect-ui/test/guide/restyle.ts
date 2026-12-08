// Restyling: a one-off, a tone of the app's own, a variant of the app's own, and a button's look
// on a link.

import type * as Part from "@kutur-kit/strict-css/Part";
import type { Html } from "effect/ui/html";

import { Button, type ButtonOptions } from "@kutur-kit/effect-ui/button";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";

import { link, type linkPart, violet, wide } from "./restyle.css.ts";

import { button } from "@kutur-kit/effect-ui/button.css";

/** What the app's link button takes: a `Button`'s options, with an override for what is left. */
export type LinkButtonOptions<Msg, R = never> = Omit<ButtonOptions<Msg, R>, "variant" | "style"> & {
  readonly style?: Part.OverrideOf<typeof linkPart>;
};

/** The app's own button: the library's, with one more look. A function, as the library's is. */
export const LinkButton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: LinkButtonOptions<Msg, R> = {},
) =>
  // The two overrides as one. They share no key: the caller's was made for the narrowed contract.
  Button(h, { ...options, variant: "ghost", style: Override.compose(link, options.style) });

export const Footer = <Msg>(
  h: Html.H<Msg>,
  on: Readonly<{ saved: Msg; upgraded: Msg; signedOut: Msg }>,
) =>
  h.div.children(
    Button(h, { variant: "solid", style: wide, onPress: on.saved }).children("Save changes"),
    Button(h, { variant: "soft", style: violet, onPress: on.upgraded }).children("Upgrade"),
    LinkButton(h, { onPress: on.signedOut }).children("Sign out"),
    // A recipe draws another element too, with every prop named: a link that reads as a button.
    Style.on(h, "a", button, {
      props: {
        variant: "ghost",
        tone: undefined,
        size: "sm",
        icon: undefined,
        active: undefined,
        disabled: undefined,
      },
    })
      .attr("href", "/docs")
      .children("Docs"),
  );
