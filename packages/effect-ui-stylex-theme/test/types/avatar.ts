// The theme's Avatar as an app uses it.
import type { Same } from "./same.ts";
import type { Avatar as UiAvatar } from "@effect/ui-kit";

import { Avatar } from "@kutur-kit/effect-ui-stylex-theme/avatar";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  large: { inlineSize: "3rem", blockSize: "3rem" },
  square: { borderRadius: 4 },
});

// The themed function takes what `Avatar` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Avatar<"Pressed">>,
  Parameters<typeof UiAvatar<"Pressed">>
> = true;

// Layers over the theme's; the parts have no state.
export const restyled = Avatar.restyle({ root: styles.large }, { root: styles.square });
