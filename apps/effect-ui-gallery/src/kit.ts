// What the pages share: the page's header, a section with a canvas and the
// call that drew it, and the glyphs the demos put in buttons. All of it is the gallery's own
// markup, drawn with @kutur-kit/effect-ui's tokens as an app draws its own.
import type { View } from "@effect/ui";
import type { Html } from "@effect/ui/html";

import { color, font, radius, size, space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  stack: { display: "grid", gap: space.x12 },
  header: { display: "grid", gap: space.x3 },
  eyebrow: {
    margin: 0,
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: font.xs,
    lineHeight: font.lineXs,
  },
  title: {
    margin: 0,
    fontSize: { default: "2rem", "@media (max-width: 40rem)": "1.75rem" },
    fontWeight: font.semibold,
    letterSpacing: "-0.035em",
    lineHeight: { default: "2.5rem", "@media (max-width: 40rem)": "2.25rem" },
    textWrap: "balance",
  },
  lead: {
    margin: 0,
    maxInlineSize: "38rem",
    color: color.fgMuted,
    fontSize: font.lg,
    lineHeight: font.lineLg,
    textWrap: "pretty",
  },
  section: { display: "grid", gap: space.x4 },
  sectionHeader: { display: "grid", gap: space.x1 },
  heading: {
    margin: 0,
    fontSize: font.lg,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineLg,
  },
  caption: {
    margin: 0,
    maxInlineSize: "38rem",
    color: color.fgMuted,
    fontSize: font.md,
    lineHeight: font.lineMd,
    textWrap: "pretty",
  },
  // The canvas and, under a hairline, the call that drew it: one card.
  figure: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    margin: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.surface,
    backgroundColor: color.bg,
  },
  // One column as wide as the card, so a demo's `inlineSize: 100%` resolves against it. Nothing
  // clips it: a focus ring and a finger's target may hang outside a demo.
  canvas: {
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    placeItems: "center",
    minBlockSize: "9rem",
    paddingBlock: space.x8,
    paddingInline: { default: space.x8, "@media (max-width: 40rem)": space.x4 },
  },
  code: {
    display: "block",
    paddingBlock: space.x3,
    paddingInline: space.x4,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: "solid",
    borderBlockStartColor: color.border,
    borderEndStartRadius: radius.surface,
    borderEndEndRadius: radius.surface,
    backgroundColor: color.bgSubtle,
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: font.xs,
    lineHeight: font.lineMd,
    overflowWrap: "anywhere",
  },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 },
  center: { justifyContent: "center" },
  icon: { flexShrink: 0, inlineSize: size.icon, blockSize: size.icon },
});

/** A page's whole content: its header and sections, one under the other. */
export const stack = <Msg>(h: Html.H<Msg>) => h.div.attrs(stylex.attrs(s.stack));

/** The top of a page: where it is, what it shows and one paragraph about it. */
export const pageHeader = <Msg>(
  h: Html.H<Msg>,
  { eyebrow, title, lead }: Readonly<{ eyebrow: string; title: string; lead: string }>,
) =>
  h.header
    .attrs(stylex.attrs(s.header))
    .children(
      h.p.attrs(stylex.attrs(s.eyebrow)).children(eyebrow),
      h.h1.attrs(stylex.attrs(s.title)).children(title),
      h.p.attrs(stylex.attrs(s.lead)).children(lead),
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
  h.section
    .attrs(stylex.attrs(s.section))
    .children(
      h.div
        .attrs(stylex.attrs(s.sectionHeader))
        .children(
          h.h2.attrs(stylex.attrs(s.heading)).children(heading),
          h.p.attrs(stylex.attrs(s.caption)).children(caption),
        ),
      h.figure
        .attrs(stylex.attrs(s.figure))
        .children(
          h.div.id(id).attrs(stylex.attrs(s.canvas)).children(content),
          h.figcaption.children(h.code.attrs(stylex.attrs(s.code)).children(code)),
        ),
    );

/** Controls side by side, which wrap where they do not fit. */
export const row = <Msg>(h: Html.H<Msg>) => h.div.attrs(stylex.attrs(s.row, s.center));

/** One option of a Select, as @effect/ui-kit takes it. */
export type Item = Readonly<{ value: string; label: string; disabled?: boolean }>;

/** Options under one heading. */
export type ItemGroup = Readonly<{ name: string; items: ReadonlyArray<Item> }>;

/** What a glyph needs of a view's `h`: `el`, which draws SVG elements in their namespace. */
type Draws<Msg> = Pick<View.HelperBase<Msg, unknown>, "el">;

// As @kutur-kit/effect-ui draws its own: 16px, stroked in currentColor, hidden from screen readers.
const glyph = <Msg>(h: Draws<Msg>, ...paths: ReadonlyArray<string>) =>
  h
    .el("svg")
    .attrs({
      "aria-hidden": "true",
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      ...stylex.attrs(s.icon),
    })
    .children(paths.map((d) => h.el("path").attr("d", d)));

export const Plus = <Msg>(h: Draws<Msg>) => glyph(h, "M8 3.5v9", "M3.5 8h9");

export const ArrowRight = <Msg>(h: Draws<Msg>) => glyph(h, "M3 8h10", "m9 4 4 4-4 4");

export const Trash = <Msg>(h: Draws<Msg>) =>
  glyph(h, "M2.75 4.25h10.5", "M6.25 4.25v-1.5h3.5v1.5", "m4 4.25.6 9h6.8l.6-9");

export const Sliders = <Msg>(h: Draws<Msg>) =>
  glyph(
    h,
    "M2.5 5h5",
    "M11.5 5h2",
    "M9.5 3.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z",
    "M2.5 11h2",
    "M8.5 11h5",
    "M6.5 9.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z",
  );
