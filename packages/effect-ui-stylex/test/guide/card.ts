// An element of the app's own, drawn as the library draws its own: one `stylex.attrs` call in the
// function that creates it, a shared look first and the caller's `style` last.

import type { Styled } from "@kutur-kit/effect-ui-stylex/style";
import type { Html } from "effect/ui/html";

import { surface, text } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  card: { display: "grid", gap: space.x2, paddingBlock: space.x5, paddingInline: space.x5 },
});

/** A card on the page. Chain its children on it. */
export const Card = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.section.attrs(stylex.attrs(surface.card, s.card, options.style));

export const Plan = <Msg>(h: Html.H<Msg>) =>
  Card(h).children(
    h.h2.attrs(stylex.attrs(text.title)).children("Pro"),
    h.p.attrs(stylex.attrs(text.muted)).children("Unlimited projects, and a team of ten."),
  );
