// @effect/ui-kit's Menubar, styled by the theme, with `restyle`.
import { Menubar as UiMenubar } from "@effect/ui-kit/Menubar";
import { MenubarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { menuTrigger } from "./internal/menu-trigger.ts";
import { themed } from "./internal/themed.ts";
import { space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // The menus side by side, on as many lines as they need.
  root: { display: "flex", flexWrap: "wrap", gap: space.xs },
  // A vertical bar stands its menus under each other, each as wide as its label.
  vertical: { flexDirection: "column", alignItems: "flex-start" },
});

// A row of menus whose triggers draw as items of the bar: their label alone, filled under the
// pointer and while their menu is open. The root says so to the themed Menu's triggers inside it,
// through menuTrigger.inBar.
const look = {
  root: (state) => [
    styles.root,
    menuTrigger.inBar,
    state.orientation === "vertical" && styles.vertical,
  ],
} satisfies MenubarStyle.Styles;

// `Menubar`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiMenubar<Msg, RV, RF>>[0],
  options: Parameters<typeof UiMenubar<Msg, RV, RF>>[1],
) => ReturnType<typeof UiMenubar<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<MenubarStyle.Styles>>(
  ...layers: MenubarStyle.Layers<List, [typeof look]>
): Call => MenubarStyle.styled(UiMenubar, look, ...layers);

/**
 * @effect/ui-kit's `Menubar`, styled by the theme: call it in a view as you would `Menubar`, and
 * keep `Menubar` from `@effect/ui-kit` for what names the component. Draw each menu inside
 * `menubar.root(h.div)` with this package's `Menu`: its trigger then shows its label alone, filled
 * under the pointer and while its menu is open.
 */
export const Menubar = themed(restyle, {});
