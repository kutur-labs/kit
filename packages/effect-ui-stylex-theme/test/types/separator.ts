// The theme's Separator as an app uses it.
import type { Separator as UiSeparator } from "@effect/ui-kit";

import { Separator } from "@kutur-kit/effect-ui-stylex-theme/separator";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ strong: { blockSize: 2 }, tall: { inlineSize: 2 } });

// What `Separator` is assignable to, the themed one is too, and so is what `restyle` returns.
export const sameCall: typeof UiSeparator = Separator;

// A state function in a layer gets the part's state.
export const restyled: typeof UiSeparator = Separator.restyle({
  root: (state) => (state.orientation === "vertical" ? styles.tall : styles.strong),
});
