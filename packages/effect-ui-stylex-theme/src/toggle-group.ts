// @effect/ui-kit's ToggleGroup, styled by the theme, with `restyle`.
import { ToggleGroup as UiToggleGroup } from "@effect/ui-kit/ToggleGroup";
import { ToggleGroupStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { themed } from "./internal/themed.ts";
import { toggle } from "./internal/toggle-look.ts";
import { space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // As wide as its items, which stand space.xs apart: each keeps its own edge and focus ring.
  root: { display: "inline-flex", gap: space.xs },
  vertical: { flexDirection: "column" },
});

// A row of toggles, or a column when vertical, each marked with the accent while pressed.
const look = {
  root: (state) => [styles.root, state.orientation === "vertical" && styles.vertical],
  item: toggle,
} satisfies ToggleGroupStyle.Styles;

// `ToggleGroup`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiToggleGroup<Msg, RV, RF>>[0],
  options: Parameters<typeof UiToggleGroup<Msg, RV, RF>>[1],
) => ReturnType<typeof UiToggleGroup<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<ToggleGroupStyle.Styles>>(
  ...layers: ToggleGroupStyle.Layers<List, [typeof look]>
): Call => ToggleGroupStyle.styled(UiToggleGroup, look, ...layers);

/**
 * @effect/ui-kit's `ToggleGroup`, styled by the theme: call it in a view as you would
 * `ToggleGroup`, and keep `ToggleGroup` from `@effect/ui-kit` for what names the component. Each
 * item is the theme's toggle, and the root lays them out in a row, or a column when vertical.
 */
export const ToggleGroup = themed(restyle, {});
