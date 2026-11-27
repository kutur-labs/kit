// @effect/ui-kit's Toggle, styled by the theme, with `restyle`.
import { Toggle as UiToggle } from "@effect/ui-kit/Toggle";
import { ToggleStyle, type Styled } from "@kutur-kit/effect-ui-stylex";

import { themed } from "./internal/themed.ts";
import { toggle } from "./internal/toggle-look.ts";

// The theme's button, with the accent on its edge and a deeper fill while pressed.
const look = { root: toggle } satisfies ToggleStyle.Styles;

const restyle = <const List extends ReadonlyArray<ToggleStyle.Styles>>(
  ...layers: ToggleStyle.Layers<List, [typeof look]>
): Styled<typeof UiToggle> => ToggleStyle.styled(UiToggle, look, ...layers);

/**
 * @effect/ui-kit's `Toggle`, styled by the theme: call it as you would `Toggle`. It is the
 * theme's button, marked with the accent while pressed.
 */
export const Toggle = themed(restyle, {});
