// A style module: everything a toast's elements can be drawn with, a recipe each. Raised
// notices in the corner at the end of the page's last line, the newest in front. At rest they
// lie stacked behind it, each a step smaller; spread, they stand in a column.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import { reduced } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { edge, focus, popup, surface, themes } from "../design/looks.css.ts";
import {
  color,
  font,
  layers,
  palette,
  shadow,
  space,
  textSize,
  time,
  type,
} from "../design/tokens.css.ts";
import { parts as buttonParts } from "./button.css.ts";

export const parts = {
  // The region's shadow holds its focus ring.
  viewport: Part.make("@kutur-kit/effect-ui/Toast.viewport", Facts.toast.viewport, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  // A toast lies where the stack puts it, and its shadow holds its focus ring.
  root: Part.make("@kutur-kit/effect-ui/Toast.root", Facts.toast.root, {
    deny: ["boxShadow", "translate", "scale", "position"],
    tokens: [...themes, layers],
  }),
  content: Part.make("@kutur-kit/effect-ui/Toast.content", Facts.toast.content, { tokens: themes }),
  text: Part.make("@kutur-kit/effect-ui/Toast.text", Part.noFacts, { tokens: themes }),
};

const stacked = Facts.toast.root.vars;

// The room between two spread toasts, and how far each toast behind the front one peeks out
// above it while they are stacked.
const gap = space.x2;

const peek = "0.625rem";

// How far up a toast lies: stacked, a step for each toast in front of it, and spread, the
// height of those toasts and a gap for each.
const lifted = Css.times(Css.times(peek, stacked.toastIndex), -1);

const spread = Css.times(Css.plus(stacked.toastOffsetY, Css.times(gap, stacked.toastIndex)), -1);

// A toast's transitions: the fade keeps its time where the user asked for less motion, and what
// moves snaps there.
const fading = (duration: typeof time.slow) =>
  Motion.transitions(
    Motion.fade("opacity", duration, time.out),
    Motion.move(Css.props("translate", "scale", "height"), Motion.calmed(duration), time.out),
  );

/**
 * The region the toasts lie in. The browser centres a popover over the page: this puts the
 * stack in the corner at the end of the last line. The toasts lie on its bottom edge and give
 * it no height, so it takes the front toast's: F6 focuses the stack itself, and its ring then
 * surrounds that toast.
 */
export const viewport = Recipe.make(parts.viewport, {
  base: Look.merge(
    focus.ring,
    surface.topLayer,
    Look.make({
      insetBlockStart: "auto",
      insetBlockEnd: space.x4,
      insetInlineStart: "auto",
      insetInlineEnd: space.x4,
      inlineSize: Css.min("22rem", Css.minus("100vw", "2rem")),
      blockSize: Facts.toast.viewport.vars.toastFrontmostHeight,
      marginBlock: 0,
      marginInline: 0,
      fontFamily: type.sans,
      fontSize: textSize.md,
      lineHeight: font.lineMd,
    }),
  ),
});

/**
 * One toast: a raised surface, as a popup's, whose shadow is the edge under its focus ring.
 * The stack lies over whatever the page shows there, text too, so the ring is drawn in the text
 * color with a halo of the toast's own fill between it and the box: it stands apart from any
 * backdrop, where the accent's ring crossed a line of text at under 3:1.
 * Every toast lies on the viewport's bottom edge, the front one over the others. Stacked, each
 * behind it is moved up by a step, shrunk by one and as tall as the front one; spread, each is
 * moved up by the toasts in front of it and keeps its own height. A box over the gap above it
 * keeps the pointer on the stack between two spread toasts.
 */
export const root = Recipe.make(parts.root, {
  base: Look.merge(
    Look.omit(surface.raised, [
      "outlineStyle",
      "outlineWidth",
      "outlineOffset",
      "outlineColor",
      "boxShadow",
    ]),
    Focus.ring({
      color: color.fg,
      width: "2px",
      gap: "2px",
      halo: color.raised,
      under: layers.edge,
      edge: edge.forced,
    }),
    Token.theme(layers, { edge: shadow.popup }),
    fading(time.slow),
    // A toast takes Tab: what lifts and shrinks it in the stack is `Focus.shown`'s.
    Focus.shown({
      translate: Css.xy(0, lifted),
      scale: Css.minus(1, Css.times(stacked.toastIndex, 0.05)),
    }),
    Look.make({
      position: "absolute",
      insetBlockStart: "auto",
      insetBlockEnd: 0,
      insetInline: 0,
      zIndex: Css.minus(1000, stacked.toastIndex),
      display: "grid",
      blockSize: stacked.toastFrontmostHeight,
      paddingBlock: space.x3,
      paddingInline: space.x4,
      overflow: "clip",
      // A focus ring inside a toast is not cut at its edge.
      overflowClipMargin: space.x1,
      transformOrigin: Css.xy("50%", "100%"),
      "::after": {
        content: Css.str(""),
        position: "absolute",
        insetInline: 0,
        insetBlockEnd: "100%",
        blockSize: gap,
      },
    }),
  ),
  variants: {
    /** Spread, a toast takes its own height, so text a user spaces wider is never cut off. */
    expanded: Recipe.flag(
      Look.merge(
        Look.make({ blockSize: "auto" }),
        Focus.shown({ translate: Css.xy(0, spread), scale: "none" }),
      ),
    ),
    /** A toast's first frame and its exit: faded, and faster out. */
    away: Recipe.flag(
      Look.merge(
        Focus.shown({ opacity: { rest: 0, [Cond.focusVisible]: 1 } }),
        fading(time.instant),
      ),
    ),
    /** A toast past the provider's limit, which effect/ui/kit makes inert. */
    limited: Recipe.flag(Look.make({ pointerEvents: "none" })),
  },
  compound: {
    // It comes from below its place, and leaves that way. Under reduced motion it fades where
    // it lies.
    below: {
      when: { away: true, expanded: false },
      look: Focus.shown({
        translate: {
          rest: Css.xy(0, Css.plus("100%", lifted)),
          [reduced]: Css.xy(0, lifted),
        },
      }),
    },
    belowSpread: {
      when: { away: true, expanded: true },
      look: Focus.shown({
        translate: {
          rest: Css.xy(0, Css.plus("100%", spread)),
          [reduced]: Css.xy(0, spread),
        },
      }),
    },
    unseen: {
      when: { limited: true, away: false },
      look: Focus.shown({ opacity: { rest: 0, [Cond.focusVisible]: 1 } }),
    },
  },
});

/**
 * What a toast holds: the title over the description, the buttons at the end, centred on both.
 * The content of a toast behind the front one hides while the stack lies stacked.
 */
export const content = Recipe.make(parts.content, {
  base: Look.merge(
    Look.make({
      display: "grid",
      gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr"), "auto", "auto"]),
      alignItems: "center",
      columnGap: space.x2,
      rowGap: space.x1,
      opacity: { [Facts.toast.content.states.behind]: 0 },
    }),
    Motion.transitions(Motion.fade("opacity", time.fast)),
  ),
  variants: {
    /** The stack is spread: every toast shows its content. */
    expanded: Recipe.flag(Look.make({ opacity: 1 })),
  },
});

/** The toast's title: the size of its text, set off by weight. */
export const title = Recipe.make(parts.text, {
  base: Look.merge(popup.title, Look.make({ gridColumnStart: 1 })),
  variants: {
    /** An error's title takes the danger color. */
    error: Recipe.flag(Look.make({ color: palette.danger })),
  },
});

/** The toast's description, under its title: quiet by weight and color. */
export const description = Recipe.make(parts.text, {
  base: Look.merge(popup.description, Look.make({ gridColumnStart: 1 })),
});

// The buttons stand on the title's line, and span the description's too where there is one, so
// they centre on the text either way.
const tall = Look.make({ gridRowEnd: Css.span(2) });

const second = Look.make({ gridColumnStart: 2, gridRowStart: 1 });

const third = Look.make({ gridColumnStart: 3, gridRowStart: 1 });

/** The place of a toast's own action, an override of a `Button`: beside the text. */
export const action = {
  line: Part.override(buttonParts.button, second),
  tall: Part.override(buttonParts.button, Look.merge(second, tall)),
};

/** The place of a toast's close button, an override of a `Button`: at the toast's end. */
export const close = {
  line: Part.override(buttonParts.button, third),
  tall: Part.override(buttonParts.button, Look.merge(third, tall)),
};
