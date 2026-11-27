// @effect/ui-kit's Toolbar, styled by the theme, with `restyle`.
import { Toolbar as UiToolbar } from "@effect/ui-kit/Toolbar";
import { ToolbarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { separator } from "./internal/separator.ts";
import { themed } from "./internal/themed.ts";
import { color, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A row of the items, the groups and the separators, space.xs apart as a ToggleGroup's items
  // are, so a group of toggles in the toolbar keeps the toolbar's rhythm. It wraps rather than
  // overflow a narrow page.
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.xs },
  column: { flexDirection: "column", alignItems: "stretch" },
  // base.quietButton mutes its label for icons. A link's label is text, which keeps the text
  // color; an <a> underlines it unless told.
  link: { color: color.text, textDecorationLine: "none" },
});

// A row of items and hairlines. A button or an input gets its look from the component it is
// drawn with, which also holds what the toolbar cannot know, such as whether a toggle is pressed:
// the toolbar's part is applied after a ToggleGroup's item or a Menu's trigger inside it, so a
// look for it here would cover theirs. The toolbar adds the disabled look alone, whose state it
// writes after a Button outside the part has read its own.
const look = {
  root: (state) => [styles.row, state.orientation === "vertical" && styles.column],
  group: (state) => [styles.row, state.orientation === "vertical" && styles.column],
  button: (state) => state.disabled && base.disabledButton,
  link: [base.button, base.quietButton, styles.link, base.focusRing],
  input: (state) => state.disabled && base.disabled,
  separator,
} satisfies ToolbarStyle.Styles;

// `Toolbar`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiToolbar<Msg, RV, RF>>[0],
  options: Parameters<typeof UiToolbar<Msg, RV, RF>>[1],
) => ReturnType<typeof UiToolbar<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<ToolbarStyle.Styles>>(
  ...layers: ToolbarStyle.Layers<List, [typeof look]>
): Call => ToolbarStyle.styled(UiToolbar, look, ...layers);

/**
 * @effect/ui-kit's `Toolbar`, styled by the theme: call it in a view as you would `Toolbar`, and
 * keep `Toolbar` from `@effect/ui-kit` for what names the component. The root lays its items out
 * in a row that wraps, or a column when vertical, with hairlines for separators. Draw a button
 * with the component that gives it its look, such as
 * `Button(h, { element: toolbar.button({ element: h.button, value }) })` or a ToggleGroup's item
 * inside `toolbar.button`: the toolbar adds the disabled look.
 */
export const Toolbar = themed(restyle, {});
