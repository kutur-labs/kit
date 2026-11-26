import type { CheckedLayers, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Form } from "@effect/ui-kit/Form";
import type * as Component from "@effect/ui/Component";

import { staticSlot, withClass } from "./internal/styled.ts";

/** Styles for the one part of a Form. */
export interface Styles {
  /**
   * The `<form>` around the fields and the submit button. @effect/ui-kit writes no state on it:
   * after a submit it focuses the first control with `aria-invalid="true"`, which a Field writes
   * on its control, so style validity there.
   */
  readonly root?: StatelessPart;
}

// Everything this module reads from @effect/ui-kit's Form, which `Supported` checks the installed
// one still has: the part it wraps, applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Form> }>;

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Form", Before>;

/**
 * `Form` whose root adds its styles as one class on the builder it gets. Call it once at module
 * scope and use the result as you would `Form` in a view. Keep `Form` itself for what names the
 * component, such as `Story.parts`. Pass several styles objects to layer them: later ones win
 * property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  form: Supported<"Form", Has, Reads, typeof Form>,
  ...layers: Layers<List>
) => {
  const root = staticSlot(layers, (styles: Styles) => styles.root);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Form<Msg, RV, RF>>[0],
    options: Parameters<typeof Form<Msg, RV, RF>>[1],
  ): ReturnType<typeof Form<Msg, RV, RF>> =>
    form(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
        }),
    });
};
