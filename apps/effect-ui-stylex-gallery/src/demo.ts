import type { View } from "@effect/ui";
import type { Html } from "@effect/ui/html";

import { sx } from "@kutur-kit/effect-ui-stylex";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { media } from "./media.stylex.ts";

/** The headings of the sidebar and the index, in their order. */
export const groups = ["Forms", "Lists and menus", "Overlays", "Feedback", "Layout"] as const;

export type Group = (typeof groups)[number];

/**
 * What every module in `src/demos/` exports as `demo`: one component of the theme on a page of
 * its own. Adding a page takes that file and its line in src/demos/index.ts, which names the
 * @effect/ui-kit component the page shows.
 *
 * - `page` draws a component of the demo's own, an `Html.component` with no props, so the demo
 *   keeps its state apart from the gallery's: `(h) => ButtonDemo(h, {})`.
 * - That component's `init` runs on the server and again in the browser to hydrate, so it must
 *   return the same Model in both: no clock, randomness or browser state.
 * - Its view draws `canvas(h, "demo", …)` first, the component as the theme draws it, and an
 *   `example(h, …)` for each way to customise it.
 */
export type Demo = Readonly<{
  group: Group;
  /** One sentence under the page's heading: what the component is for. */
  summary: string;
  page: <Msg>(h: View.HelperBase<Msg, unknown>) => View.Child<Msg>;
}>;

const mono = 'ui-monospace, "SF Mono", Menlo, monospace';

const styles = stylex.create({
  sections: { display: "grid", gap: "2.5rem" },
  section: { display: "grid", gap: space.md },
  sectionHeader: { display: "grid", gap: space.xs },
  heading: { margin: 0, fontSize: fontSize.md, fontWeight: fontWeight.strong },
  caption: { margin: 0, color: color.muted, fontSize: fontSize.sm, textWrap: "pretty" },
  figure: { display: "grid", gap: space.sm, margin: 0 },
  // One column as wide as the canvas, so a demo's `inlineSize: 100%` resolves against it. Below
  // 40rem its fill bleeds to the viewport's edges while its content keeps the page's gutter.
  // Nothing clips it, so hit areas that hang outside a demo stay whole. Its corners are a step
  // rounder than a panel's, and follow radius.panel.
  canvas: {
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    placeItems: "center",
    minBlockSize: "10rem",
    marginInline: { default: null, [media.narrow]: `calc(-1 * ${space.md})` },
    padding: { default: "2rem", [media.narrow]: space.lg },
    paddingInline: { default: null, [media.narrow]: space.md },
    borderWidth: 1,
    borderInlineWidth: { default: null, [media.narrow]: 0 },
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: { default: `calc(${radius.panel} * 1.2)`, [media.narrow]: 0 },
    backgroundColor: color.surface,
  },
  code: {
    color: color.muted,
    fontFamily: mono,
    fontSize: fontSize.xs,
    lineHeight: lineHeight.xs,
    overflowWrap: "anywhere",
  },
});

/** A demo's whole view: its canvas and examples, one under the other. */
export const sections = <Msg>(h: Html.H<Msg>) => h.div.class(sx(styles.sections));

/**
 * A surface that shows the component. The demo's first has the id `demo`, which the browser tests
 * find it by; an example's has the example's id.
 */
export const canvas = <Msg>(h: Html.H<Msg>, id: string) => h.div.id(id).class(sx(styles.canvas));

/** What an example says about itself. */
export type Example = Readonly<{
  heading: string;
  /** What the example changes, and how. */
  caption: string;
  /** The call that builds the example, such as `Button.restyle(Button.primary)`. */
  code: string;
}>;

/**
 * One way to customise a demo's component, under a heading below the demo. `content` is a canvas
 * of the example's own, `canvas(h, "primary").children(...)`, whose id is unique on the page.
 */
export const example = <Msg, R>(
  h: Html.H<Msg>,
  { heading, caption, code }: Example,
  content: View.Content<Msg, R>,
) =>
  h.section
    .class(sx(styles.section))
    .children(
      h.div
        .class(sx(styles.sectionHeader))
        .children(
          h.h2.class(sx(styles.heading)).children(heading),
          h.p.class(sx(styles.caption)).children(caption),
        ),
      h.figure
        .class(sx(styles.figure))
        .children(content, h.figcaption.children(h.code.class(sx(styles.code)).children(code))),
    );
