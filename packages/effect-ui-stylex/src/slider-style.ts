import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { Slider, SliderProps } from "@effect/ui-kit/Slider";
import type * as Component from "@effect/ui/Component";

import { slider as rules } from "./internal/functional-styles.ts";
import { has, numberOf, oneOf } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. `State` takes its type
// from them, so it promises no value the reader below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["horizontal", "vertical"] as const;

/** The state of every part of a Slider, read from the data attributes @effect/ui-kit writes on each. */
export interface State {
  /** `data-orientation`: the `orientation` prop, `"horizontal"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /** True with `data-dragging`: the pointer drags a thumb, any of them. */
  readonly dragging: boolean;
  /** True with `data-disabled`: the `disabled` prop. Each thumb's `<input>` has the native `disabled`. */
  readonly disabled: boolean;
}

/** A thumb's state. */
export interface ThumbState extends State {
  /** `data-index`: which of the sorted values the thumb shows, from 0. */
  readonly index: number;
}

/** Styles for each part of a Slider. */
export interface Styles {
  /** The element with `role="group"` around the other parts. */
  readonly root?: PartStyle<State>;
  /** The `<output>` for the value's text, which the app writes. */
  readonly value?: PartStyle<State>;
  /**
   * The `<div>` that takes pointer presses, around the track and the thumbs. @effect/ui-kit
   * measures a press along its content box, so the thumbs' and the indicator's percentages count
   * from there: make it their containing block. This package sets `touch-action: none` on it,
   * without which a browser takes a touch drag for a scroll; a horizontal slider may set `pan-y`.
   */
  readonly control?: PartStyle<State>;
  /** The element inside the control that the indicator fills. */
  readonly track?: PartStyle<State>;
  /**
   * The element inside the track that marks the filled range. @effect/ui-kit writes
   * `--slider-indicator-start` and `--slider-indicator-size` on it, percentages along the control
   * from the left, or from the bottom when vertical: place it with `var()`.
   */
  readonly indicator?: PartStyle<State>;
  /**
   * Each element the user drags, around its `<input type="range">`. @effect/ui-kit writes
   * `--slider-thumb-position` on it, a percentage along the control from the left, or from the
   * bottom when vertical: place it with `var()`. This package sets `position: relative` on it,
   * which the hidden input fills; `position: absolute` does as well. Style its focus with
   * `":focus-within"` or `":has(:focus-visible)"`: the input has the focus.
   */
  readonly thumb?: PartStyle<ThumbState>;
  readonly input?: "@effect/ui-kit hides the thumb's <input> inline and stretches it over the thumb, so it takes no styles. Style thumb, and its focus with ':has(:focus-visible)'.";
}

// Everything this module reads from @effect/ui-kit's Slider, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied, and the values of the
// orientation its states hold. The thumb's `input` builder passes through unstyled.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ thumb: WithOptions<"index" | "input"> }>>;
  Values: Readonly<Pick<State, "orientation">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Slider>;
  Values: Readonly<{ orientation: NonNullable<SliderProps["orientation"]> }>;
}>;

const stateOf = (attributes: Attributes): State => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
  dragging: has(attributes, "data-dragging"),
  disabled: has(attributes, "data-disabled"),
});

const thumbState = (attributes: Attributes): ThumbState => ({
  ...stateOf(attributes),
  index: numberOf(attributes, "data-index"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Slider", Before>;

/**
 * `Slider` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Slider` in a view. Keep `Slider`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  slider: Supported<"Slider", Has, Reads, typeof Slider>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const value = slot(layers, stateOf, (styles: Styles) => styles.value);

  const control = slot(layers, stateOf, (styles: Styles) => styles.control, {
    before: rules.control,
  });

  const track = slot(layers, stateOf, (styles: Styles) => styles.track);
  const indicator = slot(layers, stateOf, (styles: Styles) => styles.indicator);
  const thumb = slot(layers, thumbState, (styles: Styles) => styles.thumb, { before: rules.thumb });

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Slider<Msg, RV, RF>>[0],
    options: Parameters<typeof Slider<Msg, RV, RF>>[1],
  ): ReturnType<typeof Slider<Msg, RV, RF>> =>
    slider(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          value: (element) => parts.value(withClass(element, value)),
          control: (element) => parts.control(withClass(element, control)),
          track: (element) => parts.track(withClass(element, track)),
          indicator: (element) => parts.indicator(withClass(element, indicator)),
          thumb: (part) => parts.thumb({ ...part, element: withClass(part.element, thumb) }),
        }),
    });
};
