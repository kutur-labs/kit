// What the pages share: the page's header, a section with a canvas and the
// call that drew it, and the glyphs the demos put in controls. All of it is the gallery's own
// markup, drawn with the looks of ./kit.css.ts as an app draws its own.
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { Icon, type Draws } from "@kutur-kit/effect-ui/icons";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { looks as look } from "./kit.css.ts";

/** A page's whole content: its header and sections, one under the other. */
export const stack = <Msg>(h: Html.H<Msg>) => Style.on(h, "div", look.stack);

/** The top of a page: where it is, what it shows and one paragraph about it. */
export const pageHeader = <Msg>(
  h: Html.H<Msg>,
  { eyebrow, title, lead }: Readonly<{ eyebrow: string; title: string; lead: string }>,
) =>
  Style.on(h, "header", look.header).children(
    Style.on(h, "p", look.eyebrow).children(eyebrow),
    Style.on(h, "h1", look.title).children(title),
    Style.on(h, "p", look.lead).children(lead),
  );

/** What a section says about itself. */
export type Section = Readonly<{
  /** The id of the section's canvas, which the browser tests find it by. */
  id: string;
  heading: string;
  /** What the section shows, and how. */
  caption: string;
  /** The call that drew it. */
  code: string;
}>;

/**
 * One thing a component does: a heading, a sentence, the component on a canvas and the call that
 * drew it. `content` is laid out in the middle of the canvas.
 */
export const section = <Msg, R>(
  h: Html.H<Msg>,
  { id, heading, caption, code }: Section,
  ...content: ReadonlyArray<View.Content<Msg, R>>
) =>
  Style.on(h, "section", look.section).children(
    Style.on(h, "div", look.sectionHeader).children(
      Style.on(h, "h2", look.heading).children(heading),
      Style.on(h, "p", look.caption).children(caption),
    ),
    Style.on(h, "figure", look.figure).children(
      Style.on(h, "div", look.canvas).id(id).children(content),
      h.figcaption.children(Style.on(h, "code", look.code).children(code)),
    ),
  );

/** Controls side by side, which wrap where they do not fit. */
export const row = <Msg>(h: Html.H<Msg>) => Style.on(h, "div", look.row);

/** One option of a Select, as effect/ui/kit takes it. */
export type Item = Readonly<{ value: string; label: string; disabled?: boolean }>;

/** Options under one heading. */
export type ItemGroup = Readonly<{ name: string; items: ReadonlyArray<Item> }>;

// Drawn as @kutur-kit/effect-ui draws its own: in the box of the line they sit on.
export const Plus = <Msg>(h: Draws<Msg>) => Icon(h, "M8 3.5v9", "M3.5 8h9");

export const ArrowRight = <Msg>(h: Draws<Msg>) => Icon(h, "M3 8h10", "m9 4 4 4-4 4");

export const Trash = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M2.75 4.25h10.5", "M6.25 4.25v-1.5h3.5v1.5", "m4 4.25.6 9h6.8l.6-9");

export const Sliders = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M2.5 5h5",
    "M11.5 5h2",
    "M9.5 3.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z",
    "M2.5 11h2",
    "M8.5 11h5",
    "M6.5 9.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z",
  );

export const Search = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M7.25 12a4.75 4.75 0 1 0 0-9.5 4.75 4.75 0 0 0 0 9.5Z", "m10.75 10.75 2.75 2.75");

export const At = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    "M10.5 5.5v3.25a1.75 1.75 0 0 0 3.5 0V8a6 6 0 1 0-2.4 4.8",
  );

export const User = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z", "M3 13.5a5 5 0 0 1 10 0");

export const Lock = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M4 7.25h8a1 1 0 0 1 1 1v4.25a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.25a1 1 0 0 1 1-1Z",
    "M5.5 7.25V5a2.5 2.5 0 0 1 5 0v2.25",
  );

export const Globe = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Z",
    "M2 8h12",
    "M8 2c1.75 1.75 2.5 3.75 2.5 6S9.75 12.25 8 14c-1.75-1.75-2.5-3.75-2.5-6S6.25 3.75 8 2Z",
  );
