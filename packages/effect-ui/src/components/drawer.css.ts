// A style module: everything Drawer's elements can be drawn with, a recipe each. A modal sheet
// at an edge of the screen that slides in from it and follows a swipe back out, with a Dialog's
// surface, header, footer and corner button.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { reduced, rtl, squircle } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { modal, motion, surface, text, themes } from "../design/looks.css.ts";
import { color, ground, moves, pill, radius, size, space, time } from "../design/tokens.css.ts";
import { parts as buttonParts } from "./button.css.ts";

export const parts = {
  // The backdrop covers the page and fades with the swipe: a caller sets what it paints.
  backdrop: Part.make("@kutur-kit/effect-ui/Drawer.backdrop", Facts.drawer.backdrop, {
    allow: ["backgroundColor", "backdropFilter"],
    tokens: themes,
  }),
  // The sheet scrolls and moves by itself.
  popup: Part.make("@kutur-kit/effect-ui/Drawer.popup", Facts.drawer.popup, {
    deny: ["overflowInline", "overflowBlock", "translate", "transitionDuration"],
    tokens: themes,
  }),
  // Beside a drawer at the left or the right, its end is kept clear of the corner button.
  header: Part.make("@kutur-kit/effect-ui/Drawer.header", Part.noFacts, {
    deny: ["paddingInlineStart", "paddingInlineEnd"],
    tokens: themes,
  }),
  // Drawn, not styled: the grip, and the strip a swipe starts in.
  handle: Part.make("@kutur-kit/effect-ui/Drawer.handle", Part.noFacts, {
    allow: [],
    tokens: themes,
  }),
  area: Part.make("@kutur-kit/effect-ui/Drawer.area", Facts.drawer.area, {
    allow: [],
    tokens: themes,
  }),
  // A Dialog's: closed, it takes no press.
  viewport: Part.make("@kutur-kit/effect-ui/Drawer.viewport", Facts.dialog.viewport, {
    tokens: themes,
  }),
  content: Part.make("@kutur-kit/effect-ui/Drawer.content", Part.noFacts, { tokens: themes }),
  title: Part.make("@kutur-kit/effect-ui/Drawer.title", Part.noFacts, { tokens: themes }),
  description: Part.make("@kutur-kit/effect-ui/Drawer.description", Part.noFacts, {
    tokens: themes,
  }),
  footer: Part.make("@kutur-kit/effect-ui/Drawer.footer", Part.noFacts, { tokens: themes }),
};

const moved = Facts.drawer.popup.vars;

// A drawer crosses more of the screen than a dialog grows by: twice the slow time in, the slow
// time out. A fast swipe shortens the way back to rest.
const entering = Css.times(time.slow, 2);

const settling = Css.times(entering, moved.drawerSwipeStrength);

// Where the drawer rests: at its snap point, moved by the swipe that holds it.
const restingY = Css.xy(0, Css.plus(moved.drawerSnapPointOffset, moved.drawerSwipeMovementY));

const restingX = Css.xy(moved.drawerSwipeMovementX, 0);

/** The dialog's scrim, which a swipe fades by how far it has moved the drawer. */
export const backdrop = Recipe.make(parts.backdrop, {
  base: Look.merge(
    Surface.decor({
      fill: color.scrim,
      opacity: Css.minus(1, Facts.drawer.backdrop.vars.drawerSwipeProgress),
    }),
    Look.make({
      position: "fixed",
      insetBlock: 0,
      insetInline: 0,
    }),
    Motion.transitions(
      Motion.fade("opacity", entering, time.out),
      Motion.move("scale", Motion.calmed(entering), time.out),
    ),
  ),
  variants: {
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.unscaled)),
    /** Under the finger, the backdrop follows at once. */
    swiping: Recipe.flag(Motion.transitions.none),
  },
  compound: {
    // The exit's time, unless a finger holds the drawer.
    leaving: {
      when: { away: true, swiping: false },
      look: Motion.transitions(
        Motion.fade("opacity", time.slow, time.out),
        Motion.move("scale", moves.slow, time.out),
      ),
    },
  },
});

/** The layer the popup stands in, at the edge its swipe direction names. */
// A box taken out of the flow with no fill names what it lies on: the page (S1.3).
export const viewport = Recipe.make(parts.viewport, {
  base: Look.make({
    on: [ground],
    position: "fixed",
    insetBlock: 0,
    insetInline: 0,
    display: "grid",
  }),
});

// The modal corner where the sheet faces the page, and none where it meets the screen's edge.
const round = { rest: radius.modal, [squircle]: radius.modalSmooth } as const;

// The same for a side the swipe names by its physical name: `left` is the start of a
// left-to-right page and the end of a right-to-left one.
const roundAtRest = {
  rest: radius.modal,
  [squircle]: { rest: radius.modalSmooth, [rtl]: 0 },
  [rtl]: 0,
} as const;

const roundReversed = {
  rest: 0,
  [rtl]: { rest: radius.modal, [squircle]: radius.modalSmooth },
} as const;

// A sheet across the bottom or the top: as wide as the screen, and no taller than leaves the
// page a strip to be seen in.
const across = Look.make({ maxBlockSize: Css.minus("100dvh", "2rem"), translate: restingY });

// A drawer down the left or the right side.
const beside = Look.make({
  inlineSize: Css.min("24rem", Css.minus("100vw", "3rem")),
  paddingBlock: space.x6,
  translate: restingX,
});

/**
 * The sheet at the edge `edge` names: it slides in from that edge, follows a swipe and leaves
 * the way it came. A modal surface, square where it meets the screen's edge. A sheet taller
 * than the screen scrolls inside it. Positioned, for the corner button.
 */
export const popup = Recipe.make(parts.popup, {
  base: Look.merge(
    surface.modal,
    Look.make({
      position: "relative",
      display: "grid",
      gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr")]),
      alignContent: "start",
      gap: space.x4,
      paddingInline: space.x6,
      overflowBlock: "auto",
      overscrollBehavior: "contain",
    }),
    // Under reduced motion the sheet does not slide: it fades where it rests.
    Motion.transitions(
      Motion.move("translate", Motion.calmed(settling), time.out),
      Motion.fade("opacity", settling, time.out),
    ),
  ),
  variants: {
    /** The direction a swipe sends the sheet away in, which is the edge it stands at. */
    edge: Recipe.withDefault(
      {
        down: Look.merge(
          across,
          Look.make({
            alignSelf: "end",
            paddingBlockStart: space.x3,
            // Past what the screen's lower edge covers: a home indicator.
            paddingBlockEnd: Css.plus(space.x6, Css.env("safe-area-inset-bottom")),
            borderStartStartRadius: round,
            borderStartEndRadius: round,
            borderEndStartRadius: 0,
            borderEndEndRadius: 0,
          }),
        ),
        up: Look.merge(
          across,
          Look.make({
            alignSelf: "start",
            paddingBlockStart: Css.plus(space.x6, Css.env("safe-area-inset-top")),
            paddingBlockEnd: space.x3,
            borderStartStartRadius: 0,
            borderStartEndRadius: 0,
            borderEndStartRadius: round,
            borderEndEndRadius: round,
          }),
        ),
        left: Look.merge(
          beside,
          Look.make({
            justifySelf: { rest: "start", [rtl]: "end" },
            borderStartStartRadius: roundReversed,
            borderStartEndRadius: roundAtRest,
            borderEndStartRadius: roundReversed,
            borderEndEndRadius: roundAtRest,
          }),
        ),
        right: Look.merge(
          beside,
          Look.make({
            justifySelf: { rest: "end", [rtl]: "start" },
            borderStartStartRadius: roundAtRest,
            borderStartEndRadius: roundReversed,
            borderEndStartRadius: roundAtRest,
            borderEndEndRadius: roundReversed,
          }),
        ),
      },
      "down",
    ),
    /** Leaving, or not yet in: off the edge. */
    away: Recipe.flag(),
    /** Leaving. */
    leaving: Recipe.flag(),
    /** Under the finger, the sheet follows at once. */
    swiping: Recipe.flag(Motion.transitions.none),
  },
  compound: {
    // The first frame and the exit, off the edge the sheet stands at. Under reduced motion it
    // stays where it rests and fades.
    away: {
      when: { away: true },
      by: "edge",
      looks: {
        down: Look.make({
          opacity: { [reduced]: 0 },
          translate: { rest: Css.xy(0, "100%"), [reduced]: restingY },
        }),
        up: Look.make({
          opacity: { [reduced]: 0 },
          translate: { rest: Css.xy(0, "-100%"), [reduced]: restingY },
        }),
        left: Look.make({
          opacity: { [reduced]: 0 },
          translate: { rest: Css.xy("-100%", 0), [reduced]: restingX },
        }),
        right: Look.make({
          opacity: { [reduced]: 0 },
          translate: { rest: Css.xy("100%", 0), [reduced]: restingX },
        }),
      },
    },
    // The exit's time, unless a finger holds the sheet.
    leaving: {
      when: { leaving: true, swiping: false },
      look: Motion.transitions(
        Motion.move("translate", moves.slow, time.out),
        Motion.fade("opacity", time.slow, time.out),
      ),
    },
  },
});

/**
 * The grip of a sheet at the top or the bottom: a short bar centred on its free edge, which
 * tells a finger it can be swiped. It is drawn, not a control.
 */
export const handle = Recipe.make(parts.handle, {
  base: Look.merge(
    Surface.decor({ fill: Forced.as(color.border, "CanvasText") }),
    Look.make({
      justifySelf: "center",
      inlineSize: space.x10,
      blockSize: "0.3125rem",
      borderRadius: pill,
    }),
  ),
});

/** The part where a mouse drag selects text and starts no swipe: the sheet's content. */
export const content = Recipe.make(parts.content, {
  base: Look.make({ display: "grid", gap: space.x4, minInlineSize: 0 }),
});

/** The title over the description. */
export const header = Recipe.make(parts.header, {
  base: modal.header,
  variants: {
    /** Clear of the corner button, which a drawer at the left or the right has. */
    clear: Recipe.flag(modal.clear),
  },
});

export const title = Recipe.make(parts.title, { base: text.title });

export const description = Recipe.make(parts.description, { base: text.muted });

/** The actions, the main one last. */
export const footer = Recipe.make(parts.footer, { base: modal.footer });

/** The close button's place: the sheet's top corner at its end. An override of a `Button`. */
export const corner = Part.override(buttonParts.button, modal.corner);

/**
 * A strip along the edge the drawer comes from, as thick as a target, at the edge its swipe
 * moves away from. effect/ui/kit lets presses through it while it takes no swipe.
 */
export const area = Recipe.make(parts.area, {
  base: Look.make({ on: [ground], position: "fixed" }),
  variants: {
    /** The way the swipe moves. */
    swipe: Recipe.withDefault(
      {
        up: Look.make({ insetInline: 0, insetBlockEnd: 0, blockSize: size.target }),
        down: Look.make({ insetInline: 0, insetBlockStart: 0, blockSize: size.target }),
        // Physical sides: `right` is the end of a left-to-right page.
        left: Look.make({
          insetBlock: 0,
          insetInlineEnd: { rest: 0, [rtl]: "auto" },
          insetInlineStart: { [rtl]: 0 },
          inlineSize: size.target,
        }),
        right: Look.make({
          insetBlock: 0,
          insetInlineStart: { rest: 0, [rtl]: "auto" },
          insetInlineEnd: { [rtl]: 0 },
          inlineSize: size.target,
        }),
      },
      "up",
    ),
  },
});
