import { squircle } from "@kutur-kit/effect-ui/conds";
import { surface } from "@kutur-kit/effect-ui/looks";
import { color, font, radius, space, type } from "@kutur-kit/effect-ui/tokens";
// A style module: what the pages share. All of it is the gallery's own markup, drawn with
// @kutur-kit/effect-ui's tokens and looks as an app draws its own.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Surface from "@kutur-kit/strict-css/Surface";

/** From 40rem: a phone's row has less room around it. */
export const roomy = Cond.minWidth("40rem");

/** From 72rem: the links and the picker stand beside the page. */
export const wide = Cond.minWidth("72rem");

const stack = Look.make({ display: "grid", gap: space.x12 });

const header = Look.make({ display: "grid", gap: space.x3 });

const eyebrow = Look.make({
  marginBlock: 0,
  marginInline: 0,
  color: color.fgMuted,
  fontFamily: type.mono,
  fontSize: font.xs,
  lineHeight: font.lineXs,
});

const title = Look.make({
  marginBlock: 0,
  marginInline: 0,
  fontSize: { rest: "1.75rem", [roomy]: "2rem" },
  fontWeight: font.semibold,
  letterSpacing: "-0.035em",
  lineHeight: { rest: "2.25rem", [roomy]: "2.5rem" },
  textWrapStyle: "balance",
});

// Secondary text is quiet by its weight and its color.
const lead = Look.make({
  marginBlock: 0,
  marginInline: 0,
  maxInlineSize: "38rem",
  color: color.fgMuted,
  fontSize: font.lg,
  fontWeight: type.quiet,
  lineHeight: font.lineLg,
  textWrapStyle: "pretty",
});

const section = Look.make({ display: "grid", gap: space.x4 });

const sectionHeader = Look.make({ display: "grid", gap: space.x1 });

const heading = Look.make({
  marginBlock: 0,
  marginInline: 0,
  fontSize: font.lg,
  fontWeight: font.semibold,
  letterSpacing: font.tight,
  lineHeight: font.lineLg,
});

const caption = Look.make({
  marginBlock: 0,
  marginInline: 0,
  maxInlineSize: "38rem",
  color: color.fgMuted,
  fontSize: font.md,
  fontWeight: type.quiet,
  lineHeight: font.lineMd,
  textWrapStyle: "pretty",
});

// The canvas and, in a well under it, the call that drew it: one card.
const figure = Look.merge(
  surface.card,
  Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr")]),
    marginBlock: 0,
    marginInline: 0,
  }),
);

// One column as wide as the card, so a demo's `inlineSize: 100%` resolves against it. Nothing
// clips it: a focus ring and a finger's target may hang outside a demo.
const canvas = Look.make({
  boxSizing: "border-box",
  display: "grid",
  gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr")]),
  placeItems: "center",
  minBlockSize: "9rem",
  paddingBlock: space.x8,
  paddingInline: { rest: space.x4, [roomy]: space.x8 },
});

// Inset by 4px, so its corner is the card's less that: the two are concentric.
const code = Look.merge(
  Surface.own({ name: "kitCode", fill: color.bgHover, ink: color.fgMuted }),
  Look.make({
    display: "block",
    marginBlockStart: 0,
    marginBlockEnd: space.x1,
    marginInline: space.x1,
    paddingBlock: space.x3,
    paddingInline: space.x4,
    borderRadius: {
      rest: Css.minus(radius.card, space.x1),
      [squircle]: Css.minus(radius.cardSmooth, space.x1),
    },
    cornerShape: radius.curve,
    fontFamily: type.mono,
    fontSize: font.xs,
    lineHeight: font.lineMd,
    overflowWrap: "anywhere",
  }),
);

// Controls side by side, in the middle, which wrap where they do not fit.
const row = Look.make({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "center",
  gap: space.x3,
});

/** The looks of the pages' shared markup: one export, which a view imports by name. */
export const looks = {
  stack,
  header,
  eyebrow,
  title,
  lead,
  section,
  sectionHeader,
  heading,
  caption,
  figure,
  canvas,
  code,
  row,
};
