// An element of the app's own: a view function that takes `h` and an override, and returns the
// element for its caller to chain on, as the library's do.

import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type { Html } from "effect/ui/html";

import { text } from "@kutur-kit/effect-ui/looks";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { card } from "./card.css.ts";

/** A card on the page. Chain its children on it. */
export const Card = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof card> = {}) =>
  Style.on(h, "section", card, { override: options.style });

export const Plan = <Msg>(h: Html.H<Msg>) =>
  Card(h).children(
    Style.on(h, "h2", text.title).children("Pro"),
    Style.on(h, "p", text.muted).children("Unlimited projects, and a team of ten."),
  );
