// A style module: everything Avatar's elements can be drawn with, a recipe each. A circle as tall
// as a control of the size around it, so an avatar lines up with the buttons and fields in its
// row.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { rtl } from "../design/conds.css.ts";
import { edge, sizes, themes } from "../design/looks.css.ts";
import { box, color, font, pill, shadow, size, space, type } from "../design/tokens.css.ts";

// How far an avatar in a stack overlaps the one before it.
const overlap = Css.times(size.drawn, 0.25);

const half = Css.times(size.drawn, 0.5);

// A circle cut out of the avatar around a point on its middle line: the avatar that overlaps
// it, and 2px of room around that one.
const cutAt = <R extends string>(x: Css.Value<"length", R>) =>
  Css.radialGradient(
    [x, "50%"],
    ["transparent", Css.plus(half, "2px")],
    ["#000", Css.plus(half, "2.5px")],
  );

/** On a stacked `AvatarGroup`, so the avatars in it overlap with no option of their own. */
const stack = Cond.mark("avatarStack");

const stacked = Cond.within(stack);

export const parts = {
  // The circle clips its picture.
  root: Part.make("@kutur-kit/effect-ui/Avatar.root", Part.noFacts, {
    deny: ["overflowInline", "overflowBlock"],
    tokens: themes,
  }),
  image: Part.make("@kutur-kit/effect-ui/Avatar.image", Part.noFacts, { tokens: themes }),
  fallback: Part.make("@kutur-kit/effect-ui/Avatar.fallback", Part.noFacts, { tokens: themes }),
  group: Part.make("@kutur-kit/effect-ui/Avatar.group", Part.noFacts, { tokens: themes }),
};

/**
 * A circle that clips its picture. Its edge is a field's: a hairline of shadow, which keeps a
 * pale picture apart from the page, with a drop and a glow. Forced colors drop shadows, so there
 * an outline inside the box is the edge.
 */
export const root = Recipe.make(parts.root, {
  base: Look.merge(
    edge.forced,
    Look.merge(
      Surface.own({ label: "avatar", fill: color.bgHover, ink: color.fg }),
      // The avatar after this one lies over its end: a mask cuts this one back around it, so the
      // gap between two shows whatever lies behind the group. The last is whole.
      Surface.mask({
        because:
          "it cuts the edge of an avatar the next one lies over, and leaves its initials whole",
        image: {
          [stacked]: {
            rest: cutAt(Css.minus(Css.plus("100%", half), overlap)),
            [rtl]: { rest: cutAt(Css.minus(overlap, half)), [Cond.last]: "none" },
            [Cond.last]: "none",
          },
        },
      }),
      Look.make({
        // In a stacked group an avatar overlaps the one before it.
        marginInlineStart: { [stacked]: { rest: Css.times(overlap, -1), [Cond.first]: 0 } },
        marginInlineEnd: { [stacked]: 0 },
        boxSizing: "border-box",
        position: "relative",
        display: "inline-flex",
        flexShrink: 0,
        alignItems: "center",
        justifyContent: "center",
        inlineSize: size.drawn,
        blockSize: size.drawn,
        overflow: "hidden",
        borderRadius: pill,
        boxShadow: shadow.edge,
        fontFamily: type.sans,
        verticalAlign: "middle",
        userSelect: "none",
      }),
    ),
  ),
  variants: {
    /** Left out, the size around the avatar, and `md` on a page: 28, 36 or 44px. */
    size: Recipe.optional(sizes),
  },
});

/** Fills the circle whatever the picture's shape: a wide one is cropped, not squeezed. */
export const image = Recipe.make(parts.image, {
  base: Look.make({ display: "block", inlineSize: "100%", blockSize: "100%", objectFit: "cover" }),
});

/**
 * Initials or an icon, centred, at the size of the text of the controls beside it, in the ink of
 * the avatar's own surface, which the build reads over its fill.
 */
export const fallback = Recipe.make(parts.fallback, {
  base: Look.make({
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
  }),
});

/** Avatars in a row, a gap apart. Stacked, the avatars draw the overlap and stand side by side. */
export const group = Recipe.make(parts.group, {
  base: Look.make({ display: "inline-flex", alignItems: "center", gap: space.x2 }),
  variants: { stacked: Recipe.flag(Look.make({ mark: stack, gap: 0 })) },
});
