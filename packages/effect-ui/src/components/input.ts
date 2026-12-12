import type { Through } from "../internal/through.ts";
import type { parts } from "./input.css.ts";
// Input: effect/ui/kit's Input, drawn: a field's box, with an icon or a button in either cap.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as UiInput from "effect/ui/kit/Input";

import { Cross } from "../design/icons.ts";
import { Button, type ButtonOptions } from "./button.ts";
import { adornment, capButton, frame, input } from "./input.css.ts";

/** What `Input` takes beside effect/ui/kit's own options. */
export type InputLook<Msg, R = never> = Recipe.Options<typeof frame> &
  Pick<Recipe.Options<typeof input>, "invalid"> & {
    /** An icon in the start cap. The text starts a gap behind it. */
    readonly leading?: View.Content<Msg, R> | undefined;
    /**
     * An icon or an `InputClear` in the end cap. The text ends a gap before it. Keep it in every
     * render and hide the button instead, so the text's room does not change.
     */
    readonly trailing?: View.Content<Msg, R> | undefined;
    /** An override of the `<input>` itself. `style` is for the box the page lays out around it. */
    readonly inputStyle?: Part.OverrideOf<typeof parts.input> | undefined;
    /** Another part the `<input>` goes through first, as a field's `control`. */
    readonly part?: Through<Msg, "input"> | undefined;
  };

type Kit<Msg, R> = Parameters<typeof UiInput.Input<Msg, R>>[1];

/**
 * effect/ui/kit's `Input` options, with the look and the overrides of the caller's. `Style.on`
 * makes the `<input>`, so a caller gives none: a key or a name is chained on the result.
 */
export type InputOptions<Msg, R = never> = Omit<Kit<Msg, R>, "element"> & InputLook<Msg, R>;

/** Which caps of an input hold an adornment, as the `adorned` prop of its recipe. */
export const adornedBy = (leading: boolean, trailing: boolean) =>
  leading ? (trailing ? "both" : "leading") : trailing ? "trailing" : undefined;

/**
 * The box an `Input` draws around its `<input>`, with the adornments over its caps, for an input
 * another component draws: give it as that input's `wrap`, as `Input` does, and draw the input
 * with the `input` recipe and the same adornments.
 */
export const InputFrame = <Msg, R = never, Inner = never>(
  h: Pick<Html.H<Msg>, "span">,
  content: View.Content<Msg, Inner>,
  options: Pick<InputLook<Msg, R>, "size" | "leading" | "trailing" | "style"> & {
    readonly disabled?: boolean | undefined;
  } = {},
) => {
  const { size, leading, trailing, style, disabled = false } = options;
  const box = Style.on(h, "span", frame, { props: { size }, override: style });

  // A disabled input's box is marked as effect/ui/kit marks a disabled part: the adornments it
  // dims, as inactive, are parts of a control that takes no input.
  return (disabled ? box.attr("data-disabled", "") : box).children(
    leading !== undefined &&
      Style.on(h, "span", adornment, { props: { side: "leading", dimmed: disabled } }).children(
        leading,
      ),
    content,
    trailing !== undefined &&
      Style.on(h, "span", adornment, { props: { side: "trailing", dimmed: disabled } }).children(
        trailing,
      ),
  );
};

/**
 * effect/ui/kit's `Input`, drawn: call it as you would `Input`, with `size`, `leading`,
 * `trailing` and `style` beside `props` and `onUpdate`. It returns the `<input>`, so chain
 * `name`, `type` and `placeholder` on it, and draws a box around it that fills its container.
 * In a field, use `FieldInput`.
 */
export const Input = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "input" | "span">,
  options: InputOptions<Msg, R>,
) => {
  const { size, invalid, leading, trailing, style, inputStyle, part, ...kit } = options;
  const disabled = kit.props.disabled === true;

  return Style.on(h, "input", input, {
    props: {
      adorned: adornedBy(leading !== undefined, trailing !== undefined),
      invalid,
      disabled,
    },
    override: inputStyle,
    part: (element) =>
      UiInput.Input(h, { ...kit, element: part === undefined ? element : part(element) }),
    // The box is drawn around the finished input, whatever the caller chains on it.
    wrap: (drawn) => InputFrame(h, drawn, { size, leading, trailing, style, disabled }),
  });
};

/** What `InputClear` takes: effect/ui/kit's `Button` options, a name and whether it shows. */
export type InputClearOptions<Msg, R = never> = Pick<ButtonOptions<Msg, R>, "props" | "onPress"> & {
  /** The button's name. `"Clear"` when left out. */
  readonly label?: string | undefined;
  /** Keeps the button's place and takes it out of sight and reach: for an empty input. */
  readonly hidden?: boolean | undefined;
};

/**
 * A button with a cross for an input's `trailing`, which fills the end cap. Send the message
 * that empties the value from `onPress`, and pass `hidden` while there is nothing to clear.
 */
export const InputClear = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button" | "svg" | "path">,
  options: InputClearOptions<Msg, R> = {},
) => {
  const { label, hidden, ...button } = options;

  return Button(h, {
    ...button,
    variant: "ghost",
    icon: "only",
    style: hidden === true ? capButton.hidden : capButton.shown,
  })
    .attr("aria-label", label ?? "Clear")
    .children(Cross(h));
};
