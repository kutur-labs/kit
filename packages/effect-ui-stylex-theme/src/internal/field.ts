// Styles the form-field looks share, so that fields draw alike: Input, NumberField, OTPField,
// Combobox and a Field's own input their control, Select and DatePicker their trigger, Checkbox and
// RadioGroup their mark's edge, every field its invalid edge, and Dialog and Field their
// description.
import * as stylex from "@stylexjs/stylex";

import { color, fontSize, fontWeight, lineHeight, radius, size, space } from "../tokens.stylex.ts";

// A field's text starts as far from its edge as a list item's from its panel's, counting the
// panel's padding, so a value lines up with the options under it.
const inset = `calc(${space.sm} + ${space.xs})`;

// `--_eus-field-edge` is what a Field tells its control: `field.invalid` sets it, on the Field's
// `control` and `member`, and every control's look reads it for its edge and its focus ring, with
// the control's own color as the fallback. A Field's part and the control's own part are two parts
// on one element, where the part applied last wins a property both set. So a border color from
// the Field would lose to the Input's in `Input(h, { element: field.control(h.input) })`, the
// order @effect/ui-kit documents, and win only in the other. A custom property is the Field's
// alone, so the edge shows in either order. It is no token, hence the underscore: no app sets it,
// and it is set on an element, where a token's `--eus-*` property would change nothing.
const restEdge = `var(--_eus-field-edge, ${color.border})`;

const hoverEdge = `var(--_eus-field-edge, ${color.control})`;

// A well has no edge of its own, and keeps the invalid one.
const wellEdge = "var(--_eus-field-edge, transparent)";

const well = `color-mix(in oklab, ${color.text} 8%, ${color.surface})`;

export const field = stylex.create({
  // The <input> or <textarea>: fills its container, at least size.control tall. At rest a
  // hairline and the subtle fill mark it, as base.button's do, and a hover turns the edge to
  // color.control, the 3:1 of WCAG 1.4.11; focus adds the ring. The block padding centres one line
  // in size.control, so a one-row textarea matches an input. Take base.hoverEase with it, and
  // field.ring after base.focusRing. `readonly` is an attribute the app or @effect/ui-kit writes on
  // the element, which no part's state holds for an Input or a Field's control, so the well of
  // field.readOnly is drawn from the attribute here, under the pointer too: StyleX ranks ':hover'
  // over ':is()'.
  control: {
    boxSizing: "border-box",
    inlineSize: "100%",
    minBlockSize: size.control,
    margin: 0,
    paddingBlock: `calc((${size.control} - ${lineHeight.md}) / 2 - 1px)`,
    paddingInline: inset,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: {
      default: restEdge,
      ":is([readonly])": wellEdge,
      ":hover": {
        default: null,
        "@media (hover: hover)": { default: hoverEdge, ":is([readonly])": wellEdge },
      },
    },
    borderRadius: radius.control,
    backgroundColor: { default: color.subtle, ":is([readonly])": well },
    color: color.text,
    fontFamily: "inherit",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    cursor: { default: null, ":is([readonly])": "default" },
    transitionProperty: "border-color",
    "::placeholder": { color: color.muted, opacity: 1 },
  },
  // A button that holds a field's value, such as a Select's trigger: base.button inset like the
  // control's text, and flat beside an Input. Its edge is base.button's, which a Field turns to
  // its invalid one. Take it after base.button.
  button: {
    paddingInline: inset,
    borderColor: {
      default: restEdge,
      ":hover": { default: null, "@media (hover: hover)": hoverEdge },
    },
    boxShadow: "none",
  },
  // As wide as each other, so a Select, a Combobox and a DatePicker line up in a form.
  wide: { minInlineSize: "12rem" },
  // A button with a mark at its end, such as a field.button or Menu's trigger with a chevron: the
  // mark sits closer to the end than the label to the start, as an icon's own side bearing already
  // pads it.
  trigger: { paddingInlineEnd: space.sm, textAlign: "start" },
  // A well: a deeper fill alone marks it, and it takes no hover edge or text cursor, since it takes
  // no input. Muted text would read as a placeholder. The mix resolves on the field, so it follows
  // a part's colors. Forced colors draw a transparent border in the system's color, so the field
  // keeps an edge there.
  readOnly: { borderColor: wellEdge, backgroundColor: well, cursor: "default" },
  // For a Field's `control` and `member` while the field is invalid: the edge of the control drawn
  // on the same element, whichever of the two parts is applied last.
  invalid: { "--_eus-field-edge": color.danger },
  // After base.focusRing on a part that can be a Field's control: the focus ring takes the invalid
  // edge's color too, so a focused invalid field still reads as invalid.
  ring: { outlineColor: `var(--_eus-field-edge, ${color.accent})` },
  // The edge of a checkbox's box or a radio's ring, at the 3:1 of WCAG 1.4.11, and once checked.
  mark: { borderColor: hoverEdge },
  markOn: { borderColor: `var(--_eus-field-edge, ${color.accent})` },
  // A column of marks with their labels, such as a radio group's radios, in the font of a control.
  // A row is one line of that font tall at least, so the gap keeps the centres of two marks
  // size.target apart, and their targets from overlapping under a finger.
  choices: {
    display: "flex",
    flexDirection: "column",
    gap: `max(${space.sm}, ${size.target} - ${lineHeight.md})`,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // A field's parts one under the other: its label, its control, its description and its error.
  stack: { display: "grid", gap: space.xs, minInlineSize: 0 },
  label: {
    color: color.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.sm,
  },
  // Usually a <p>, whose margin the browser sets.
  description: {
    margin: 0,
    color: color.muted,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    textWrap: "pretty",
  },
  // A number shown beside a control, such as a slider's value: its digits keep one width as it
  // changes.
  value: { fontVariantNumeric: "tabular-nums" },
  // A label that holds its control's value after its text, as Slider, Meter and Progress show it:
  // the value sits at the end, over the end of the track.
  valueLabel: { display: "flex", justifyContent: "space-between", gap: space.sm },
  // What is wrong with the field, in the invalid edge's color.
  invalidDescription: { color: color.danger },
});
