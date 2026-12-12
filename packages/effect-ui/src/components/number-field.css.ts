// A style module: everything a NumberField's elements can be drawn with. A field for a number
// with a minus button in its start cap and a plus button in its end cap, and a scrub area,
// usually around its label, that a drag across changes the number from.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import { disabled, field, frame, sizes, surface, themes } from "../design/looks.css.ts";
import { box, color, layers } from "../design/tokens.css.ts";
import { parts as inputParts } from "./input.css.ts";

export const parts = {
  stepper: Part.make("@kutur-kit/effect-ui/NumberField.stepper", Facts.numberField.stepper, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  scrubArea: Part.make("@kutur-kit/effect-ui/NumberField.scrubArea", Facts.numberField.scrubArea, {
    tokens: themes,
  }),
  scrubAreaCursor: Part.make(
    "@kutur-kit/effect-ui/NumberField.scrubAreaCursor",
    Facts.numberField.scrubAreaCursor,
    {
      deny: ["display", "translate", "scale", "rotate"],
      tokens: themes,
    },
  ),
  root: Part.make("@kutur-kit/effect-ui/NumberField.root", Part.noFacts, { tokens: themes }),
  group: Part.make("@kutur-kit/effect-ui/NumberField.group", Part.noFacts, { tokens: themes }),
};

/**
 * The field's parts one under the other, a gap apart, as a `FieldRoot`'s are: the scrub area or
 * label, the group and what goes under it.
 */
export const root = Recipe.make(parts.root, {
  base: field.root,
  variants: {
    /** The size of every part. Left out, the size around the field, and `md` on a page. */
    size: Recipe.optional(sizes),
  },
});

/**
 * The box the page lays out, as an Input's: the input lies over all of it and the buttons over
 * its caps, so neither changes its size and a press between them reaches the input.
 */
export const group = Recipe.make(parts.group, {
  base: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks(["auto", Css.minmax(0, "1fr"), "auto"]),
    alignItems: "center",
    inlineSize: "100%",
    minInlineSize: 0,
    fontSize: box.font,
    lineHeight: box.line,
  }),
});

/**
 * What a NumberField sets on an Input's `<input>`: the number in the middle, between its
 * buttons, in digits of one width, so it holds still as it steps.
 */
export const centred = Part.override(
  inputParts.input,
  Look.make({ fontVariantNumeric: "tabular-nums", textAlign: "center" }),
);

/** The contract of a NumberField's `<input>`: an Input's, less what `centred` sets. */
export const number = Part.narrow(inputParts.input, centred);

/**
 * A button that fills its cap: a ghost button as wide as the field is tall, so its mark is
 * where an icon would be. It shows the pointer by its color alone, as a fill would repaint the
 * field's end. It is out of the tab order: the arrow keys step from the input.
 */
export const stepper = Recipe.make(parts.stepper, {
  base: Look.merge(
    // effect/ui/kit keeps a held press from selecting text, inline.
    Look.omit(frame.quiet, ["userSelect"]),
    Focus.shown({ opacity: { [Facts.numberField.stepper.states.disabled]: 0.5 } }),
    Look.make({
      zIndex: 1,
      gridRowStart: 1,
      // A stepper at the end of its range takes no press: WCAG 2.2 asks no ratio of its mark.
      contrast: { [Facts.numberField.stepper.states.disabled]: Contrast.inactive },
      pointerEvents: { [Facts.numberField.stepper.states.disabled]: "none" },
    }),
  ),
  variants: {
    /** The cap it lies over. */
    side: {
      start: Look.make({ gridColumnStart: 1 }),
      end: Look.make({ gridColumnStart: 3 }),
    },
    /** A button of a field that is off or read-only steps nothing. */
    disabled: disabled,
  },
});

/**
 * As wide as what it holds, so a drag starts on the label and not in the row beside it. Its
 * cursor says which way to drag, and is the pointer's own while the field takes no drag.
 */
export const scrubArea = Recipe.make(parts.scrubArea, {
  base: Look.make({ display: "flex", justifySelf: "start" }),
  variants: {
    /** The way a drag changes the number. */
    direction: Recipe.withDefault(Recipe.literals(["horizontal", "vertical"]), "horizontal"),
    /** A field that is off or read-only takes no drag. */
    locked: Recipe.flag(Look.make({ cursor: "auto" })),
  },
  compound: {
    drag: {
      when: { locked: false },
      by: "direction",
      looks: {
        horizontal: Look.make({ cursor: "ew-resize" }),
        vertical: Look.make({ cursor: "ns-resize" }),
      },
    },
  },
});

/**
 * The mark that stands in for the pointer: drawn in the text color with a halo in the page's,
 * so it shows on either.
 */
export const scrubAreaCursor = Recipe.make(parts.scrubAreaCursor, {
  base: Look.merge(
    Look.replace(surface.topLayer, Look.make({ color: color.fg })),
    Look.make({
      display: "grid",
      filter: Css.filter({ dropShadow: { blur: "1px", color: color.bg } }),
      fontSize: box.font,
      lineHeight: box.line,
    }),
  ),
});
