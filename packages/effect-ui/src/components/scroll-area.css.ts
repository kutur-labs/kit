// A style module: everything ScrollArea's elements can be drawn with, a recipe each: a viewport
// without the browser's scrollbars, and thin round thumbs along its end and bottom edges that
// show under the pointer and while it scrolls.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { hover } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { focus, themes } from "../design/looks.css.ts";
import { color, layers, pill, time } from "../design/tokens.css.ts";

// A scrollbar's thickness: a thumb of 6px in 2px of room on each side, so it stays off the edge
// and a rounded corner of the root.
const room = "0.125rem";

const thumbSize = "0.375rem";

const thickness = Css.plus(thumbSize, Css.times(room, 2));

const insets = ["insetBlockStart", "insetBlockEnd", "insetInlineStart", "insetInlineEnd"] as const;

export const parts = {
  root: Part.make("@kutur-kit/effect-ui/ScrollArea.root", Facts.scrollArea.root, {
    tokens: themes,
  }),
  // Its shadow holds its focus ring.
  viewport: Part.make("@kutur-kit/effect-ui/ScrollArea.viewport", Facts.scrollArea.viewport, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  content: Part.make("@kutur-kit/effect-ui/ScrollArea.content", Facts.scrollArea.content, {
    tokens: themes,
  }),
  scrollbar: Part.make("@kutur-kit/effect-ui/ScrollArea.scrollbar", Facts.scrollArea.scrollbar, {
    deny: insets,
    tokens: themes,
  }),
  // effect/ui/kit writes the thumb's length along the scrollbar, and moves it.
  thumb: Part.make("@kutur-kit/effect-ui/ScrollArea.thumb", Facts.scrollArea.thumb, {
    deny: ["inlineSize", "blockSize"],
    tokens: themes,
  }),
  corner: Part.make("@kutur-kit/effect-ui/ScrollArea.corner", Facts.scrollArea.corner, {
    deny: insets,
    tokens: themes,
  }),
};

const orientation = Recipe.withDefault(Recipe.literals(["vertical", "horizontal"]), "vertical");

/**
 * As a grid or flex item it may be narrower than what it holds, which is what it scrolls: an
 * item is otherwise at least as wide as its content.
 */
export const root = Recipe.make(parts.root, { base: Look.make({ minInlineSize: 0 }) });

/**
 * Fills the root, which the app sizes, and takes its corner, so the focus ring, which the root
 * clips if it clips, is drawn inside along it. Scrolling to its end leaves the page still.
 */
export const viewport = Recipe.make(parts.viewport, {
  base: Look.merge(
    focus.inside,
    Look.make({
      boxSizing: "border-box",
      blockSize: "100%",
      // A root bounded by its `maxBlockSize` alone scrolls at that bound.
      maxBlockSize: "inherit",
      borderRadius: "inherit",
      overscrollBehavior: "contain",
    }),
  ),
});

/**
 * A block formatting context, so the margins of what it holds stay inside it and count in the
 * height the viewport scrolls.
 */
export const content = Recipe.make(parts.content, { base: Look.make({ display: "flow-root" }) });

/**
 * Hidden until the pointer is over the area or it scrolls, and fading out slowly after: a
 * transition takes the duration of the look it runs to. Hidden, it takes no pointer, so a press
 * on the edge it lies over reaches what is under it: the end of a line, a control. A flex
 * container along its orientation, so the thumb, whose length effect/ui/kit sets, is as thick as
 * the room inside the padding.
 */
export const scrollbar = Recipe.make(parts.scrollbar, {
  base: Look.merge(
    Motion.transitions(Motion.fade("opacity", time.slow, time.out)),
    Look.make({
      boxSizing: "border-box",
      display: "flex",
      paddingBlock: room,
      paddingInline: room,
      opacity: 0,
      pointerEvents: "none",
    }),
  ),
  variants: {
    /** `vertical` (default), along the end edge, or `horizontal`, along the bottom one. */
    orientation: Recipe.like(orientation, {
      vertical: Look.make({ flexDirection: "column", inlineSize: thickness }),
      horizontal: Look.make({ blockSize: thickness }),
    }),
    shown: Recipe.flag(
      Look.merge(
        Look.make({ opacity: 1, pointerEvents: "auto" }),
        Motion.transitions(Motion.fade("opacity", time.instant, time.out)),
      ),
    ),
  },
});

/**
 * A pill in the color of the page's strong lines, darker under the pointer. Forced colors keep
 * it in the text's color, and in the selection's under the pointer: a grey of the author's would
 * be drawn over the user's colors, as the thumb keeps its own.
 */
export const thumb = Recipe.make(parts.thumb, {
  base: Look.merge(
    Surface.decor({
      fill: {
        rest: Forced.as(color.borderStrong, "CanvasText"),
        [hover]: Forced.as(color.fgMuted, "Highlight"),
      },
    }),
    Look.make({ flexShrink: 0, borderRadius: pill }),
    Motion.transitions(Motion.fade("backgroundColor", time.instant)),
  ),
  variants: {
    orientation: Recipe.like(orientation, {
      vertical: Look.make({ inlineSize: "100%" }),
      horizontal: Look.make({ blockSize: "100%" }),
    }),
  },
});

/** Where the two scrollbars meet. */
export const corner = Recipe.make(parts.corner, {
  base: Surface.clear,
});
