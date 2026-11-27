// @effect/ui-kit's Collapsible, styled by the theme, with `restyle` and `chevron`.
import { Collapsible as UiCollapsible } from "@effect/ui-kit/Collapsible";
import { CollapsibleStyle } from "@kutur-kit/effect-ui-stylex";

import { panel, trigger } from "./internal/collapsible-look.ts";
import { chevron, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";

// A full-width quiet button, filled on hover, over a flat panel that opens over its height.
const look = {
  trigger,
  panel: panel("collapsible"),
} satisfies CollapsibleStyle.Styles;

// `Collapsible`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiCollapsible<Msg, RV, RF>>[0],
  options: Parameters<typeof UiCollapsible<Msg, RV, RF>>[1],
) => ReturnType<typeof UiCollapsible<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<CollapsibleStyle.Styles>>(
  ...layers: CollapsibleStyle.Layers<List, [typeof look]>
): Call => CollapsibleStyle.styled(UiCollapsible, look, ...layers);

/**
 * @effect/ui-kit's `Collapsible`, styled by the theme: call it in a view as you would
 * `Collapsible`, and keep `Collapsible` from `@effect/ui-kit` for what names the component. The
 * panel opens and closes over its height and fades, and @effect/ui-kit removes it when that
 * transition ends.
 */
export const Collapsible = themed(restyle, {
  /**
   * A chevron for the trigger, after its label, which the trigger puts at its end: it turns over
   * while the panel is open. Pass the view's parts, as
   * `collapsible.trigger(h.button).children("Details", Collapsible.chevron(h, collapsible))`.
   */
  chevron: <Msg>(h: Draws<Msg>, collapsible: Readonly<{ open: boolean }>) =>
    chevron(h, collapsible.open),
});
