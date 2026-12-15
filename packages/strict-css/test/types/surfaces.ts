// What the types refuse of fills, opacity, filters and colors the check of contrast reads only
// as a constructor writes them (scratchpad/design/a11y-sound/SPEC.md S1, S4, S5, S6, S11). Each
// refused program is under a `@ts-expect-error`, beside the one that answers it, which must
// compile. The run refuses the same (test/surfaces.test.ts).
import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import * as Forced from "../../src/Forced.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Reveal from "../../src/Reveal.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";

const ground = Surface.ground("surfacesTypes", { fill: "#ffffff", ink: "#171717" });

const nums = Token.vars("surfacesTypesNums", { half: 0.5 });

// --- S1: a fill is written by a Surface ----------------------------------------------------------

// @ts-expect-error -- a fill of a look
Look.make({ backgroundColor: "#ffffff" });

// @ts-expect-error -- an image of a look
Look.make({ backgroundImage: Css.url("/a.png") });

// @ts-expect-error -- a background longhand of a look
Look.make({ backgroundSize: "cover" });

// @ts-expect-error -- a fill of a pseudo-element's fields
Look.make({ "::before": { content: Css.str(""), backgroundColor: "#ffffff" } });

// @ts-expect-error -- a fill of keyframes
Motion.keyframes({ from: { backgroundColor: "#ffffff" } });

// A region what lies on the page lies on; a control's own fill and label; a fill with no text.
Surface.make(ground, { label: "surfacesRegion", fill: "#f4f4f4", ink: "#171717" });

Surface.own({
  label: "surfacesOwn",
  fill: { rest: "transparent", [Cond.hover]: "#eeeeee" },
  ink: "#171717",
  placeholder: "#5c5c5c",
});

Surface.decor({ fill: "#d4d4d4", image: Css.url("/a.png"), size: "cover", repeat: "no-repeat" });

Look.merge(Surface.clear, Look.make({ color: "#171717" }));

// A pseudo-element's fill is a Surface's look.
Look.make({
  "::before": Look.merge(
    Surface.decor({ fill: "#d4d4d4" }),
    Look.make({ content: Css.str(""), inlineSize: "1px" }),
  ),
});

// @ts-expect-error -- a decor of a key it does not write
Surface.decor({ color: "#171717" });

// @ts-expect-error -- an own surface's label is spelt as a group's name
Surface.own({ label: "Own", fill: "#ffffff", ink: "#171717" });

// A label is a sentence's name for the surface, and none is needed: the build gives the id.
Surface.own({ fill: "#fafafa", ink: "#171717" });

Surface.make(ground, { fill: "#f5f5f5", ink: "#171717" });

// @ts-expect-error -- a surface takes no name: its id is the build's, and its label says nothing of it
Surface.own({ name: "surfacesNamed", fill: "#ffffff", ink: "#171717" });

// @ts-expect-error -- two surfaces on one element
Look.merge(Surface.decor({ fill: "#d4d4d4" }), Surface.clear);

// A helper that passes a label on takes it as a union of literals, whose spelling the types
// check; a string, or a generic label, is no literal to check. (Called with two labels, this one
// makes one surface under two: the build refuses that, SC123.)
export const tile = (label: "tileCard" | "tilePanel") =>
  Surface.own({ label, fill: "#ffffff", ink: "#171717" });

export const tileOfString = (label: string) =>
  // @ts-expect-error -- a label is a literal the types can spell-check
  Surface.own({ label, fill: "#ffffff", ink: "#171717" });

export const tileOfGeneric = <const L extends string>(label: L) =>
  // @ts-expect-error -- a generic label is checked only once it is a literal, which here it is not
  Surface.own({ label, fill: "#ffffff", ink: "#171717" });

// --- S4: an opacity is a literal -----------------------------------------------------------------

Look.make({
  opacity: { rest: 1, [Cond.disabled]: 0.5 },
  contrast: { [Cond.disabled]: Contrast.inactive },
});

Look.make({ opacity: 0 });

// @ts-expect-error -- an opacity through a token
Look.make({ opacity: nums.half });

// @ts-expect-error -- an opacity of a calculation
Look.make({ opacity: Css.minus(1, 0.5) });

// A decor holds no text: any opacity.
Surface.decor({ fill: "#000000", opacity: Css.minus(1, nums.half) });

// --- S5: nothing repaints colors after paint where text is read ---------------------------------

Look.make({ filter: Css.filter({ dropShadow: { y: "1px", color: "#000000" } }) });

Look.make({ backdropFilter: Css.filter({ blur: "8px" }), mixBlendMode: "normal" });

// @ts-expect-error -- a filter that changes the colors text is drawn in
Look.make({ filter: Css.filter({ contrast: 0.3 }) });

// @ts-expect-error -- a blur of the text itself
Look.make({ filter: Css.filter({ blur: "1px" }) });

// @ts-expect-error -- a filter's reference, which the build does not read
Look.make({ filter: Css.url("#grain") });

// @ts-expect-error -- a blend of the text with what is under it
Look.make({ mixBlendMode: "multiply" });

// @ts-expect-error -- a backdrop filter that changes the colors text is read over
Look.make({ backdropFilter: Css.filter({ saturate: 1.8, blur: "8px" }) });

Surface.decor({ filter: Css.filter({ grayscale: 1 }), mixBlend: "multiply" });

// --- S6: text clipped to a background is one fill ------------------------------------------------

// @ts-expect-error -- a decor's fill clipped to text
Surface.decor({ fill: "#0068d6", clip: "text" });

Look.merge(Surface.textFill({ fill: "#0068d6" }), Look.make({ fontWeight: 700 }));

// --- S11: colors every engine draws alike --------------------------------------------------------

Css.mix("#0068d6", 86, "#000000", "oklab");

// @ts-expect-error -- a mix in a polar space
Css.mix("#0068d6", 86, "#000000", "oklch");

// @ts-expect-error -- a mix the long way round the hue
Css.mix("#0068d6", 86, "#000000", "hsl longer hue");

Css.from("#0068d6", "oklab", { l: (l) => Css.times(l, 0.9) });

// @ts-expect-error -- a relative color in a polar space
Css.from("#0068d6", "oklch", { l: (l) => Css.times(l, 0.9) });

// Round c2: each was taken by the types and refused when the module ran.
// @ts-expect-error -- a name with a hyphen
Surface.own({ label: "a-b", fill: "#ffffff", ink: "#171717" });

// @ts-expect-error -- a name with an underscore
Surface.own({ label: "a_b", fill: "#ffffff", ink: "#171717" });

// @ts-expect-error -- a decor of no field
Surface.decor({});

// @ts-expect-error -- a reveal of a look that hides nothing
Reveal.onHover(Look.empty, { focus: Cond.focusWithin, touch: "shown" });

Surface.make(Surface.ground("surfacesThemeGround", { fill: "#ffffff", ink: "#171717" }), {
  label: "surfacesThemed",
  fill: "#ffffff",
  ink: "#171717",
  // @ts-expect-error -- a theme is tokens alone
  theme: Look.make({ color: "#171717" }),
});

// @ts-expect-error -- Forced.as inside a mix
Css.mix(Forced.as("#171717", "CanvasText"), 50, "#ffffff");

// @ts-expect-error -- and inside a shadow
Css.shadow({ y: "1px", color: Forced.as("#171717", "CanvasText") });

// Round c3: a fill animated in keyframes, and a Surface's look given as a frame, were sent to a
// Surface, which a frame takes none of.
// @ts-expect-error -- a fill in a frame
Motion.keyframes({ from: { backgroundColor: "#fef08a" } });

Motion.keyframes({
  // @ts-expect-error -- a look as a frame
  from: Surface.own({ label: "surfacesFrame", fill: "#fef08a", ink: "#171717" }),
});

const soft = Token.vars("brandMix", { fg: Css.mix("#000000", 40, "#ffffff") });

const strong = Token.vars("brandMix", { fg: Css.mix("#000000", 60, "#ffffff") });

Token.theme(soft, { fg: strong.fg });

// @ts-expect-error -- the same share and colors identify the same token
Token.theme(soft, { fg: soft.fg });

const red = Token.vars("channels", { fg: Css.rgb(255, 0, 0) });

const blue = Token.vars("channels", { fg: Css.rgb(0, 0, 255) });

Token.theme(red, { fg: blue.fg });
