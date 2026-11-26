import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Field } from "@effect/ui-kit/Field";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/**
 * A field's state, read from the data attributes @effect/ui-kit writes on every part alike, so
 * the label, the control and the error can each show it.
 */
export interface State {
  /**
   * True with `data-disabled`: the `disabled` prop, or a disabled `Fieldset` around the field.
   * `control` and `member` get the attribute only from a disabled field and otherwise keep the
   * one another component's part wrote on the same element, such as a disabled Input's, so there
   * it means the element is disabled by either.
   */
  readonly disabled: boolean;
  /**
   * True with `data-invalid`: the `invalid` prop is `true`. A disabled field keeps it and draws
   * no error.
   */
  readonly invalid: boolean;
  /**
   * True with `data-valid`: the `invalid` prop is `false`. A field whose `invalid` is left out,
   * as before it is validated, is neither valid nor invalid.
   */
  readonly valid: boolean;
  /** True with `data-touched`: the control, the group or the `focusWithin` wrapper lost focus once. */
  readonly touched: boolean;
  /**
   * True with `data-focused`: the control, or an element inside the group or the `focusWithin`
   * wrapper, has focus. Every part has it then: style the focused element itself with
   * `':focus-visible'`. Never true while `disabled` is. An OTPField writes the attribute on its
   * root and slots too, so on an element that is also one of those, the part applied last says.
   */
  readonly focused: boolean;
  /** True with `data-dirty`: the `dirty` prop. */
  readonly dirty: boolean;
  /**
   * True with `data-filled`: the `filled` prop. An OTPField writes the attribute on its root and
   * slots too, so on an element that is also one of those, the part applied last says.
   */
  readonly filled: boolean;
}

/** Styles for each part of a Field. */
export interface Styles {
  /** The element around the field's other parts, usually a `<div>`. */
  readonly root?: PartStyle<State>;
  /** The `<label>` that names the control. */
  readonly label?: PartStyle<State>;
  /**
   * The field's one control: an `<input>`, `<textarea>`, `<select>` or `<button>`. It is often
   * another component's part too, as in `checkbox.root(field.control(h.button))` or
   * `Input(h, { element: field.control(h.input) })`. Both parts' styles then become one class,
   * in which the part applied last wins a property both set: the checkbox's and the input's in
   * those two. For the field's styles to win, such as an invalid border over the control's own,
   * apply the field's part last, `field.control(checkbox.root(h.button))`, or set the property
   * in one of the two only.
   */
  readonly control?: PartStyle<State>;
  /** The element that names a group, drawn with `group`. */
  readonly legend?: PartStyle<State>;
  /** The element around a group's controls. It gets `role="group"` unless it is a `<fieldset>`. */
  readonly group?: PartStyle<State>;
  /** The element around a control and its popup, for a control whose focus moves into the popup. */
  readonly focusWithin?: PartStyle<State>;
  /**
   * Each control of a group, or the trigger inside `focusWithin`. As `control`, it is often
   * another component's part too, as in `select.trigger(field.member(h.button))`, and the part
   * applied last wins a property both set.
   */
  readonly member?: PartStyle<State>;
  /** The element that describes the control. Drawing it needs the `described` prop. */
  readonly description?: PartStyle<State>;
  /**
   * The element with the error message, a `role="alert"`. It is drawn only while the field is
   * invalid and enabled, so its state always has `invalid`.
   */
  readonly error?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Field, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Field> }>;

const stateOf = (attributes: Attributes): State => ({
  disabled: has(attributes, "data-disabled"),
  invalid: has(attributes, "data-invalid"),
  valid: has(attributes, "data-valid"),
  touched: has(attributes, "data-touched"),
  focused: has(attributes, "data-focused"),
  dirty: has(attributes, "data-dirty"),
  filled: has(attributes, "data-filled"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Field", Before>;

/**
 * `Field` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Field` in a view. Keep `Field` itself
 * for what names the component, such as `Story.parts`. Pass several styles objects to layer
 * them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  field: Supported<"Field", Has, Reads, typeof Field>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const label = slot(layers, stateOf, (styles: Styles) => styles.label);
  const control = slot(layers, stateOf, (styles: Styles) => styles.control);
  const legend = slot(layers, stateOf, (styles: Styles) => styles.legend);
  const group = slot(layers, stateOf, (styles: Styles) => styles.group);
  const focusWithin = slot(layers, stateOf, (styles: Styles) => styles.focusWithin);
  const member = slot(layers, stateOf, (styles: Styles) => styles.member);
  const description = slot(layers, stateOf, (styles: Styles) => styles.description);
  const error = slot(layers, stateOf, (styles: Styles) => styles.error);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Field<Msg, RV, RF>>[0],
    options: Parameters<typeof Field<Msg, RV, RF>>[1],
  ): ReturnType<typeof Field<Msg, RV, RF>> =>
    field(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          label: (element) => parts.label(withClass(element, label)),
          control: (element) => parts.control(withClass(element, control)),
          legend: (element) => parts.legend(withClass(element, legend)),
          group: (element) => parts.group(withClass(element, group)),
          focusWithin: (element) => parts.focusWithin(withClass(element, focusWithin)),
          member: (element) => parts.member(withClass(element, member)),
          description: (element) => parts.description(withClass(element, description)),
          error: (element) => parts.error(withClass(element, error)),
        }),
    });
};
