// NumberField: the elements of effect/ui/kit's NumberField, drawn. A field for a number with a
// minus button in its start cap and a plus button in its end cap, and a scrub area, usually
// around its label, that a drag across changes the number from.

import type { Size } from "../design/looks.ts";
import type { Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as NumberField from "effect/ui/kit/NumberField";

import * as stylex from "@stylexjs/stylex";

import { Icon, Minus, Plus } from "../design/icons.ts";
import { control, field, sizes, surface } from "../design/looks.ts";
import { box, color } from "../design/tokens.stylex.ts";
import { buttonStyles } from "./button.ts";
import { inputStyles } from "./input.ts";

export { NumberField } from "effect/ui/kit/NumberField";

/** What `NumberField`'s view gets: its parts, and its state as plain values. */
export type NumberFieldParts = Component.Headless.Parts<typeof NumberField.NumberField>;

const s = stylex.create({
  // The box the page lays out, as an Input's: the input lies over all of it and the buttons over
  // its caps, so neither changes its size and a press between them reaches the input.
  group: {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr) auto",
    alignItems: "center",
    inlineSize: "100%",
    minInlineSize: 0,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // The number in the middle, between its buttons, in digits of one width, so it holds still as
  // it steps.
  input: { fontVariantNumeric: "tabular-nums", textAlign: "center" },
  // A button fills its cap: as wide as the field is tall, so its mark is where an icon would be.
  // It shows the pointer by its color alone, as a fill would repaint the field's end. It is out
  // of the tab order: the arrow keys step from the input.
  stepper: {
    // effect/ui/kit keeps a held press from selecting text, inline.
    userSelect: null,
    zIndex: 1,
    gridRowStart: 1,
    backgroundColor: "transparent",
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
    // The one state the parts object does not carry for a button: effect/ui/kit marks the one
    // whose bound the value is at with this attribute alone.
    opacity: { default: null, ":is([data-disabled])": 0.5 },
    pointerEvents: { default: null, ":is([data-disabled])": "none" },
  },
  start: { gridColumnStart: 1 },
  end: { gridColumnStart: 3 },
  // As wide as what it holds, so a drag starts on the label and not in the row beside it. The
  // cursor says which way to drag.
  scrubArea: { display: "flex", justifySelf: "start", cursor: "ew-resize" },
  vertical: { cursor: "ns-resize" },
  locked: { cursor: "auto" },
  // The pointer lock hides the pointer, and effect/ui/kit moves this element in its place. The
  // mark is drawn in the text color with a halo in the page's, so it shows on either.
  cursor: {
    display: "grid",
    color: color.fg,
    filter: `drop-shadow(0 0 1px ${color.bg})`,
    fontSize: box.font,
    lineHeight: box.line,
  },
});

/**
 * The `<div>` around the field: the scrub area or label, the group and what goes under it, a gap
 * apart, as a `FieldRoot`'s parts are. `size` is the size of all of them.
 */
export const NumberFieldRoot = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "root">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the field, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  numberField.root(
    h.div.attrs(
      stylex.attrs(field.root, options.size !== undefined && sizes[options.size], options.style),
    ),
  );

/**
 * The `<div>` the page lays out around the input and its buttons: as wide as its container. Chain
 * `NumberFieldDecrement`, `NumberFieldInput` and `NumberFieldIncrement` on it, in that order.
 */
export const NumberFieldGroup = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "group">,
  options: Styled = {},
) => numberField.group(h.div.attrs(stylex.attrs(s.group, options.style)));

/**
 * The `<input>`: a field's box, the number centred between the buttons. Pass a `Field`'s control
 * as `element`, as `field.control(h.input)`, and its `invalid`.
 */
export const NumberFieldInput = <Msg, R = never>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "input" | "disabled">,
  options: Styled<Not<"boxShadow" | "paddingInline">> &
    Readonly<{
      /** The value is wrong: the edge and the focus ring take the danger color. */
      invalid?: boolean | undefined;
      element?:
        | Html.VoidElement<Msg, R, Html.EventsOf<"input">, HTMLInputElement, "input">
        | undefined;
    }> = {},
) =>
  numberField.input(
    (options.element ?? h.input).attrs(
      stylex.attrs(
        inputStyles({
          leading: true,
          trailing: true,
          invalid: options.invalid,
          disabled: numberField.disabled,
        }),
        s.input,
        options.style,
      ),
    ),
  );

type StepperOptions = Styled<Not<"boxShadow" | "userSelect">> &
  Readonly<{
    /** Takes this button alone out of use. */
    disabled?: boolean | undefined;
  }>;

// A button of a field that is off or read-only steps nothing: it dims and takes no pointer.
const stepper = (
  numberField: Pick<NumberFieldParts, "disabled" | "readOnly">,
  side: "start" | "end",
  { disabled, style }: StepperOptions,
) =>
  stylex.attrs(
    buttonStyles({ variant: "ghost", icon: "only" }),
    s.stepper,
    s[side],
    (numberField.disabled || numberField.readOnly || disabled === true) && control.disabled,
    style,
  );

/** The minus in the start cap, which effect/ui/kit names "Decrease". */
export const NumberFieldDecrement = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "decrement" | "disabled" | "readOnly">,
  options: StepperOptions = {},
) =>
  numberField
    .decrement({
      element: h.button.attrs(stepper(numberField, "start", options)),
      disabled: options.disabled,
    })
    .children(Minus(h));

/** The plus in the end cap, which effect/ui/kit names "Increase". */
export const NumberFieldIncrement = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "increment" | "disabled" | "readOnly">,
  options: StepperOptions = {},
) =>
  numberField
    .increment({
      element: h.button.attrs(stepper(numberField, "end", options)),
      disabled: options.disabled,
    })
    .children(Plus(h));

/**
 * A `<span>` that a drag across changes the number from: put the field's label in it. Its
 * cursor says which way to drag. Chain `NumberFieldScrubAreaCursor` in it as well.
 */
export const NumberFieldScrubArea = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "scrubArea" | "disabled" | "readOnly">,
  options: Styled<Not<"touchAction" | "userSelect">> &
    Readonly<{
      /** `horizontal` when left out. */
      direction?: "horizontal" | "vertical" | undefined;
      /** How many pixels the pointer moves for one step: 2 when left out. */
      pixelSensitivity?: number | undefined;
      /** How far the cursor goes from the area before it comes back on the other side. */
      teleportDistance?: number | undefined;
    }> = {},
) => {
  const { direction, pixelSensitivity, teleportDistance, style } = options;

  return numberField.scrubArea({
    element: h.span.attrs(
      stylex.attrs(
        s.scrubArea,
        direction === "vertical" && s.vertical,
        (numberField.disabled || numberField.readOnly) && s.locked,
        style,
      ),
    ),
    direction,
    pixelSensitivity,
    teleportDistance,
  });
};

/**
 * The cursor that stands in for the pointer while a drag holds it: arrows both ways. `undefined`
 * unless a drag is under way.
 */
export const NumberFieldScrubAreaCursor = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "scrubAreaCursor">,
  options: Styled<Placed & Not<"transform" | "pointerEvents">> = {},
) =>
  numberField
    .scrubAreaCursor(h.span.attrs(stylex.attrs(surface.topLayer, s.cursor, options.style)))
    ?.children(Icon(h, "M1.75 8h12.5", "m4.25 5.5-2.5 2.5 2.5 2.5", "m11.75 5.5 2.5 2.5-2.5 2.5"));
