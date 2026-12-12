// A style module: everything an Input's elements can be drawn with. A field's box, with an icon
// or a button in either cap.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { disabled, field, focus, sizes, themes } from "../design/looks.css.ts";
import { box, color, glyph, layers, size } from "../design/tokens.css.ts";
import { parts as buttonParts } from "./button.css.ts";

export const parts = {
  // The input's shadow holds its focus ring, and its inline padding is the room its adornments
  // leave the text. A caller's `inputStyle` is made for it.
  input: Part.make("@kutur-kit/effect-ui/Input.input", Part.noFacts, {
    deny: ["boxShadow", "paddingInlineStart", "paddingInlineEnd"],
    tokens: [...themes, layers],
  }),
  // The box the page lays out, which `Input`'s `style` restyles: the key of the component is its
  // (round contracts1: an override made for the key named after the component went to `style`
  // and was refused, as the frame's key was another).
  frame: Part.make("@kutur-kit/effect-ui/Input", Part.noFacts, { tokens: themes }),
  adornment: Part.make("@kutur-kit/effect-ui/Input.adornment", Part.noFacts, { tokens: themes }),
};

/**
 * The box the page lays out: as wide as its container. The input lies over all of it and the
 * adornments over the input's caps, so the input is the whole target, a press on an icon reaches
 * the field, and no adornment changes the box's size. It holds the field's line, which is an
 * adornment's box.
 */
export const frame = Recipe.make(parts.frame, {
  base: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks(["auto", Css.minmax(0, "1fr"), "auto"]),
    alignItems: "center",
    inlineSize: "100%",
    minInlineSize: 0,
    fontSize: box.font,
    lineHeight: box.line,
  }),
  variants: {
    /** Left out, the size around the input: its `FieldRoot`'s, and `md` on a page. */
    size: Recipe.optional(sizes),
  },
});

/**
 * The `<input>`: a field's box at a fixed height, so the browser centres the line as it does in
 * every input. The browser's own look of a search field leaves with `appearance`. Draw an
 * `<input>` another component of effect/ui/kit makes with it, such as DateField's:
 * `Style.on(h, "input", input, { props, part })`.
 */
export const input = Recipe.make(parts.input, {
  base: Look.merge(
    field.box,
    Look.make({
      gridRowStart: 1,
      gridColumnStart: 1,
      gridColumnEnd: -1,
      inlineSize: "100%",
      minInlineSize: 0,
      blockSize: size.height,
      appearance: "none",
      textOverflow: "ellipsis",
    }),
  ),
  variants: {
    /** Which caps hold an adornment: the text starts a gap behind one, and ends a gap before. */
    adorned: Recipe.optional({
      leading: Look.make({ paddingInlineStart: size.capText, paddingInlineEnd: size.cap }),
      trailing: Look.make({ paddingInlineStart: size.cap, paddingInlineEnd: size.capText }),
      both: Look.make({ paddingInline: size.capText }),
    }),
    /** The value is wrong: the edge and the focus ring take the danger color. */
    invalid: Recipe.flag(field.invalid),
    disabled: disabled,
  },
});

/**
 * An adornment's box: the line, in the cap, over the input. It takes no pointer, so a press on
 * an icon reaches the input; a button in it takes the pointer back.
 */
export const adornment = Recipe.make(parts.adornment, {
  base: Look.make({
    zIndex: 1,
    display: "inline-flex",
    gridRowStart: 1,
    alignItems: "center",
    justifyContent: "center",
    inlineSize: glyph,
    blockSize: glyph,
    color: color.fgMuted,
    pointerEvents: "none",
  }),
  variants: {
    side: {
      leading: Look.make({ gridColumnStart: 1, marginInlineStart: size.cap, marginInlineEnd: 0 }),
      trailing: Look.make({ gridColumnStart: 3, marginInlineStart: 0, marginInlineEnd: size.cap }),
    },
    // The mark of a field that takes no input, which WCAG 2.2 asks no ratio of.
    dimmed: Recipe.flag(Look.make({ opacity: 0.5, contrast: Contrast.inactive })),
  },
});

// A button in a cap fills it: as wide as the field is tall, so its mark is where an icon would
// be. Its ring is drawn inside it, and it shows the pointer by its color alone, as a fill would
// repaint the field's end.
const inCap = Look.merge(focus.inset, Look.make({ pointerEvents: "auto" }));

const quiet = field.capButton;

/**
 * The `style` of a ghost `Button` with `icon: "only"` that lies in an input's cap, as
 * `InputClear` and a date picker's trigger do. `active` keeps the color it has under the
 * pointer, for a trigger whose popup shows, and `hidden` keeps its place out of sight and
 * reach, so the text's room is the same with and without it.
 */
export const capButton = {
  shown: Part.override(buttonParts.button, Look.merge(inCap, quiet)),
  active: Part.override(buttonParts.button, Look.merge(inCap, field.capButtonActive)),
  hidden: Part.override(
    buttonParts.button,
    Look.merge(inCap, quiet, Look.make({ visibility: "hidden" })),
  ),
};
