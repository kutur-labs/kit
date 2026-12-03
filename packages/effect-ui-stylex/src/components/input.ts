// Input: effect/ui/kit's Input, drawn: a field's box, with an icon or a button in either cap.

import type { Size } from "../design/looks.ts";
import type { Not, Style, Styled } from "../mechanism/style.ts";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import * as stylex from "@stylexjs/stylex";
import * as UiInput from "effect/ui/kit/Input";

import { Cross } from "../design/icons.ts";
import { control, field, focus, sizes } from "../design/looks.ts";
import { box, color, size } from "../design/tokens.stylex.ts";
import { Button, type ButtonOptions } from "./button.ts";

const s = stylex.create({
  // The box the page lays out: as wide as its container. The input lies over all of it and the
  // adornments over the input's caps, so the input is the whole target, a press on an icon reaches
  // the field, and no adornment changes the box's size. It holds the field's line, which is
  // an adornment's box.
  root: {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr) auto",
    alignItems: "center",
    inlineSize: "100%",
    minInlineSize: 0,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // A fixed height, so the browser centres the line as it does in every input. The browser's own
  // look of a search field leaves with `appearance`.
  input: {
    gridRowStart: 1,
    gridColumnStart: 1,
    gridColumnEnd: -1,
    inlineSize: "100%",
    minInlineSize: 0,
    blockSize: size.height,
    appearance: "none",
    textOverflow: "ellipsis",
    "::placeholder": { color: color.fgMuted, opacity: 1 },
  },
  // The text starts a gap behind an adornment, and at the cap without one.
  behindLeading: { paddingInline: `${size.capText} ${size.cap}` },
  beforeTrailing: { paddingInline: `${size.cap} ${size.capText}` },
  between: { paddingInline: size.capText },
  // An adornment's box: the line, in the cap, over the input. It takes no pointer, so a press on
  // an icon reaches the input; a button in it takes the pointer back.
  adornment: {
    zIndex: 1,
    display: "inline-flex",
    gridRowStart: 1,
    alignItems: "center",
    justifyContent: "center",
    inlineSize: size.icon,
    blockSize: size.icon,
    color: color.fgMuted,
    pointerEvents: "none",
  },
  leading: { gridColumnStart: 1, marginInline: `${size.cap} 0` },
  trailing: { gridColumnStart: 3, marginInline: `0 ${size.cap}` },
  dimmed: { opacity: 0.5 },
  // The clear button fills the cap: as wide as the field is tall, so its cross is where an icon
  // would be. It shows the pointer by its color alone, as a fill would repaint the field's end.
  clear: {
    backgroundColor: "transparent",
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
    pointerEvents: "auto",
  },
  // After `clear`: the color it has under the pointer, kept while its popup shows.
  active: { color: color.fg },
  // Kept in its place and out of reach, so the text's room is the same with and without it.
  hidden: { visibility: "hidden" },
});

/** What `Input` takes beside effect/ui/kit's own options. */
export type InputLook<Msg, R = never> = Styled &
  Readonly<{
    /** Left out, the size around the input: its `FieldRoot`'s, and `md` on a page. */
    size?: Size | undefined;
    /** The value is wrong: the edge and the focus ring take the danger color. */
    invalid?: boolean | undefined;
    /** An icon in the start cap. The text starts a gap behind it. */
    leading?: View.Content<Msg, R> | undefined;
    /**
     * An icon or an `InputClear` in the end cap. The text ends a gap before it. Keep it in every
     * render and hide the button instead, so the text's room does not change.
     */
    trailing?: View.Content<Msg, R> | undefined;
    /** Styles of the `<input>` itself. `style` is for the box the page lays out around it. */
    inputStyle?: Style<Not<"boxShadow" | "paddingInline">> | undefined;
  }>;

/** effect/ui/kit's `Input` options, with the look and styles of the caller's over it. */
export type InputOptions<Msg, R = never> = Parameters<typeof UiInput.Input<Msg, R>>[1] &
  InputLook<Msg, R>;

/** What an `<input>` drawn as a field is in: its adornments, its verdict and whether it is off. */
export type InputState = Readonly<{
  leading?: boolean | undefined;
  trailing?: boolean | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
}>;

/**
 * An `Input`'s look as a value, for an `<input>` another component of effect/ui/kit draws, such
 * as DateField's: the field's box, the text's room beside the adornments `InputFrame` puts in
 * its caps, the danger edge and the dimmed look. The input's own styles go after it.
 */
export const inputStyles = ({ leading, trailing, invalid, disabled }: InputState = {}) =>
  [
    focus.ring,
    field.box,
    s.input,
    leading === true && trailing !== true && s.behindLeading,
    leading !== true && trailing === true && s.beforeTrailing,
    leading === true && trailing === true && s.between,
    invalid === true && field.invalid,
    disabled === true && control.disabled,
  ] as const;

/**
 * The box an `Input` draws around its `<input>`, with the adornments over its caps, for an input
 * another component draws: chain it in that input's `forward`, as `Input` does, and draw the
 * input with `inputStyles` and the same adornments.
 */
export const InputFrame = <Msg, R = never>(
  h: Html.H<Msg>,
  input: View.Content<Msg, R>,
  options: Pick<InputLook<Msg, R>, "size" | "leading" | "trailing" | "style"> &
    Readonly<{ disabled?: boolean | undefined }> = {},
) => {
  const { size: sized, leading, trailing, style, disabled = false } = options;

  return h.span
    .attrs(stylex.attrs(s.root, sized !== undefined && sizes[sized], style))
    .children(
      leading !== undefined &&
        h.span.attrs(stylex.attrs(s.adornment, s.leading, disabled && s.dimmed)).children(leading),
      input,
      trailing !== undefined &&
        h.span
          .attrs(stylex.attrs(s.adornment, s.trailing, disabled && s.dimmed))
          .children(trailing),
    );
};

/**
 * effect/ui/kit's `Input`, drawn: call it as you would `Input`, with `size`, `leading`,
 * `trailing` and `style` beside `props` and `onUpdate`. It returns the `<input>` builder, so
 * chain `name`, `type` and `placeholder` on it, and draws a box around it that fills its
 * container. In a field, use `FieldInput`.
 */
export const Input = <Msg, R = never>(h: Html.H<Msg>, options: InputOptions<Msg, R>) => {
  const { size, invalid, leading, trailing, style, inputStyle, ...input } = options;
  const disabled = input.props.disabled === true;

  return UiInput.Input(h, {
    ...input,
    element: (input.element ?? h.input).attrs(
      stylex.attrs(
        inputStyles({
          leading: leading !== undefined,
          trailing: trailing !== undefined,
          invalid,
          disabled,
        }),
        inputStyle,
      ),
    ),
    // `forward` draws the box around the finished input, whatever the caller chains on it.
  }).forward((node) => InputFrame(h, node, { size, leading, trailing, style, disabled }));
};

/** What `InputClear` takes: effect/ui/kit's `Button` options, a name and whether it shows. */
export type InputClearOptions<Msg, R = never> = Pick<
  ButtonOptions<Msg, R>,
  "props" | "onPress" | "element"
> &
  Readonly<{
    /** The button's name. `"Clear"` when left out. */
    label?: string | undefined;
    /** Keeps the button's place and takes it out of sight and reach: for an empty input. */
    hidden?: boolean | undefined;
  }>;

/**
 * The `style` of a ghost `Button` with `icon: "only"` that lies in an input's cap, as
 * `InputClear` and a date picker's trigger do: it fills the cap, its ring is drawn inside it and
 * it shows the pointer by its color alone. `active` keeps that color, for a trigger whose popup
 * shows, and `hidden` keeps its place out of sight and reach.
 */
export const capButtonStyles = ({
  active,
  hidden,
}: Readonly<{ active?: boolean | undefined; hidden?: boolean | undefined }> = {}) =>
  [focus.inside, s.clear, active === true && s.active, hidden === true && s.hidden] as const;

/**
 * A button with a cross for an input's `trailing`, which fills the end cap. Send the message
 * that empties the value from `onPress`, and pass `hidden` while there is nothing to clear.
 */
export const InputClear = <Msg, R = never>(
  h: Html.H<Msg>,
  options: InputClearOptions<Msg, R> = {},
) => {
  const { label, hidden, ...button } = options;

  return Button(h, {
    ...button,
    variant: "ghost",
    icon: "only",
    style: capButtonStyles({ hidden }),
  })
    .attr("aria-label", label ?? "Clear")
    .children(Cross(h));
};
