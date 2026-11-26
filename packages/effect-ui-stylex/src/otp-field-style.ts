import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { OTPField } from "@effect/ui-kit/OTPField";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/**
 * The state of the root and of every slot, read from the data attributes @effect/ui-kit writes on
 * each. A `Field`'s `group` and `member` write `data-disabled`, `data-filled` and `data-focused`
 * too: apply the field's part first, `otpField.root(field.group(h.div))`, as @effect/ui-kit
 * says, so these are the code's own.
 */
export interface State {
  /** True with `data-disabled`. Every slot also has the native `disabled`. */
  readonly disabled: boolean;
  /** True with `data-readonly`. The slots keep the navigation keys and drop the editing ones. */
  readonly readOnly: boolean;
  /** True with `data-required`. */
  readonly required: boolean;
  /** True with `data-complete`, on the root and on every slot: each slot has a character. */
  readonly complete: boolean;
  /**
   * True with `data-filled`. On the root, the code is not empty; on a slot, that slot has a
   * character.
   */
  readonly filled: boolean;
  /**
   * True with `data-focused`: a slot has focus. The root and every slot have it then, not the
   * focused slot alone: style that one with `':focus-visible'`. Never true while `disabled` is.
   */
  readonly focused: boolean;
}

/** Styles for each part of an OTPField. */
export interface Styles {
  /**
   * The element around the slots, a `role="group"`. After your children @effect/ui-kit adds
   * elements of its own to it: a `hidden` `<span>` for each slot and a visually hidden `<input>`
   * with the whole code. They take up no room and count in no `gap`, but `:last-child`,
   * `:nth-child` and a descendant selector such as `input` match them, so style the slots
   * through `input` here.
   */
  readonly root?: PartStyle<State>;
  /** Each slot: an `<input>` that holds one character. */
  readonly input?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's OTPField, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ input: WithOptions<"index"> }>>;
}>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof OTPField> }>;

const stateOf = (attributes: Attributes): State => ({
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
  complete: has(attributes, "data-complete"),
  filled: has(attributes, "data-filled"),
  focused: has(attributes, "data-focused"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "OTPField", Before>;

/**
 * `OTPField` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `OTPField` in a view. Keep
 * `OTPField` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  otpField: Supported<"OTPField", Has, Reads, typeof OTPField>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const input = slot(layers, stateOf, (styles: Styles) => styles.input);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof OTPField<Msg, RV, RF>>[0],
    options: Parameters<typeof OTPField<Msg, RV, RF>>[1],
  ): ReturnType<typeof OTPField<Msg, RV, RF>> =>
    otpField(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          input: (part) => parts.input({ ...part, element: withClass(part.element, input) }),
        }),
    });
};
