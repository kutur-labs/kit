// A style module: a meter whose width is a number the page computes, in a row that names itself
// for what is inside it, with a fill that is the meter's own.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { ground, palette } from "./tokens.css.ts";

/** A number the view gives: the share of the track that is filled, written inline. */
const share = Token.dynamic("share", { unit: "%", initial: 0 });

/**
 * The fill is the meter's own. `Token.local` registers a property that does not inherit, so a
 * theme of an element around the meter does not set it, and the contract below lists no group.
 */
const fill = Token.local("fill", { color: "#0068d6" });

/** A mark: the row names itself, and a look inside reads the row's state. */
const row = Cond.mark("row");

export const rowLook = Look.make({ mark: row, display: "grid", gap: "0.25rem" });

/** A caller may set the height, and nothing else. */
export const track = Part.make("app/Meter.track", Part.noFacts, { allow: ["blockSize"] });

export const meter = Recipe.make(track, {
  base: Look.merge(
    // A bar: no text on it, at any opacity, which may change while the row around it is
    // hovered.
    Surface.decor({ fill: fill.color, opacity: { rest: 0.75, [Cond.within(row, Cond.hover)]: 1 } }),
    Look.make({ inlineSize: share, blockSize: "0.25rem" }),
  ),
  // A theme of a local group sets its tokens on the element the recipe draws.
  variants: { full: Recipe.flag(Token.theme(fill, { color: "#1a7f37" })) },
  // The recipe lists the number, so its view gives it as a prop.
  dynamic: { share },
});

/**
 * Keyframes are made by Motion.keyframes and run by Motion.animate. A frame holds values, never
 * branches. Each stop of keyframes on text is read as a state of it: an opacity there is 0 or 1.
 * Under reduced motion this one plays none.
 */
const pulse = Motion.keyframes({ "50%": { opacity: 0 } }, { reduced: "none" });

/**
 * A label shown while the page waits: a pseudo-element is a key with fields of its own, and the
 * animation stops for a user who asked for less motion.
 */
export const waiting = Look.merge(
  Look.make({
    "::after": { content: Css.content([Css.str("…")], { alt: "" }), color: palette.text },
  }),
  Motion.animations(Motion.animate(pulse, { duration: "1s", iterations: "infinite" })),
);

/**
 * A spinner of twelve steps. Its stops are counted as changes, 13 in a second, and the statement
 * says none of them flashes an area; the build's report lists it.
 */
const spin = Motion.keyframes(
  { to: { rotate: "1turn" } },
  {
    reduced: "none",
    flashes: Motion.noFlash({ because: "twelve spokes turn in place; no area changes luminance" }),
  },
);

export const spinning = Motion.animations(
  Motion.animate(spin, { duration: "1s", iterations: "infinite", easing: Css.steps(12) }),
);

/**
 * A look for `<html>`: the head takes a look, or a recipe with no dynamic prop. `<html>` paints
 * the app's one ground.
 */
export const page = Surface.page(ground);
