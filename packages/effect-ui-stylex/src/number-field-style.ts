import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { NumberField } from "@effect/ui-kit/NumberField";
import type * as Component from "@effect/ui/Component";

import { popoverBox } from "./internal/functional-styles.ts";
import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/** The state of every part of a NumberField, read from the data attributes @effect/ui-kit writes on each. */
export interface State {
  /**
   * True with `data-disabled`: the `disabled` prop. A stepper button also has it while the value
   * is at that button's bound, and with the button's own `disabled`. The buttons have
   * `aria-disabled`, never the native `disabled`, so `:disabled` does not match them; the input
   * has the native one.
   */
  readonly disabled: boolean;
  /**
   * True with `data-readonly`. The buttons of a read-only field step nothing and have
   * `aria-disabled`, without `disabled` here.
   */
  readonly readOnly: boolean;
  /** True with `data-required`. The input also has the native `required`. */
  readonly required: boolean;
  /** True with `data-scrubbing`: a drag across a scrub area is under way. */
  readonly scrubbing: boolean;
}

/** Styles for each part of a NumberField. */
export interface Styles {
  /**
   * The element around every other part. After your children @effect/ui-kit adds a visually
   * hidden `<input type="number">` of its own to it, which holds the form value: it takes up no
   * room, but `:last-child` and a descendant selector such as `input` match it.
   */
  readonly root?: PartStyle<State>;
  /** The element with `role="group"` around the input and the buttons. */
  readonly group?: PartStyle<State>;
  /** The `<input>` the number is typed in. */
  readonly input?: PartStyle<State>;
  /** The `<button>` that takes a step away. @effect/ui-kit keeps a held press from selecting text. */
  readonly decrement?: PartStyle<State>;
  /** The `<button>` that adds a step. @effect/ui-kit keeps a held press from selecting text. */
  readonly increment?: PartStyle<State>;
  /**
   * The element that is dragged across to change the value, usually the field's label.
   * @effect/ui-kit keeps the drag from scrolling the page and from selecting text. Give it a
   * `cursor`, such as `ew-resize`.
   */
  readonly scrubArea?: PartStyle<State>;
  /**
   * The element that stands in for the pointer while a drag holds the pointer lock, which hides
   * the real one. It is drawn only then, as a popover in the top layer, wherever your view puts
   * it. @effect/ui-kit pins it to the viewport's corner and moves it with `transform`, centred on
   * the pointer, so give it a size and something to show. This package takes the border,
   * padding, background and scrolling a browser gives a popover off it; your styles replace
   * that.
   */
  readonly scrubAreaCursor?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's NumberField, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied. The buttons and the scrub
// area take an options object of which only `element` is required.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{ decrement: WithOptions; increment: WithOptions; scrubArea: WithOptions }>
  >;
}>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof NumberField> }>;

const stateOf = (attributes: Attributes): State => ({
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
  scrubbing: has(attributes, "data-scrubbing"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "NumberField", Before>;

/**
 * `NumberField` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `NumberField` in a view. Keep
 * `NumberField` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  numberField: Supported<"NumberField", Has, Reads, typeof NumberField>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const group = slot(layers, stateOf, (styles: Styles) => styles.group);
  const input = slot(layers, stateOf, (styles: Styles) => styles.input);
  const decrement = slot(layers, stateOf, (styles: Styles) => styles.decrement);
  const increment = slot(layers, stateOf, (styles: Styles) => styles.increment);
  const scrubArea = slot(layers, stateOf, (styles: Styles) => styles.scrubArea);

  // The cursor is a manual popover, so the browser gives it the box of one.
  const scrubAreaCursor = slot(layers, stateOf, (styles: Styles) => styles.scrubAreaCursor, {
    before: popoverBox.reset,
  });

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof NumberField<Msg, RV, RF>>[0],
    options: Parameters<typeof NumberField<Msg, RV, RF>>[1],
  ): ReturnType<typeof NumberField<Msg, RV, RF>> =>
    numberField(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          group: (element) => parts.group(withClass(element, group)),
          input: (element) => parts.input(withClass(element, input)),
          decrement: (part) =>
            parts.decrement({ ...part, element: withClass(part.element, decrement) }),
          increment: (part) =>
            parts.increment({ ...part, element: withClass(part.element, increment) }),
          scrubArea: (part) =>
            parts.scrubArea({ ...part, element: withClass(part.element, scrubArea) }),
          scrubAreaCursor: (element) => parts.scrubAreaCursor(withClass(element, scrubAreaCursor)),
        }),
    });
};
