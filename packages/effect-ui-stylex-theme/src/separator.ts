// @effect/ui-kit's Separator, styled by the theme, with `restyle`.
import { Separator as UiSeparator } from "@effect/ui-kit/Separator";
import { SeparatorStyle, type Styled } from "@kutur-kit/effect-ui-stylex";

import { separator } from "./internal/separator.ts";
import { themed } from "./internal/themed.ts";

// A hairline: across its container, or as tall as the row it stands in when vertical.
const look = { root: separator } satisfies SeparatorStyle.Styles;

const restyle = <const List extends ReadonlyArray<SeparatorStyle.Styles>>(
  ...layers: SeparatorStyle.Layers<List, [typeof look]>
): Styled<typeof UiSeparator> => SeparatorStyle.styled(UiSeparator, look, ...layers);

/**
 * @effect/ui-kit's `Separator`, styled by the theme: call it as you would `Separator`. It draws a
 * hairline and sets no margin. A vertical one is as tall as the flex row it stands in.
 */
export const Separator = themed(restyle, {});
