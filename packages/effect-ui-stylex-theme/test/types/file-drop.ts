// The theme's FileDrop as an app uses it.
import type { Same } from "./same.ts";
import type { FileDrop as UiFileDrop } from "@effect/ui-kit";

import { FileDrop } from "@kutur-kit/effect-ui-stylex-theme/file-drop";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `FileDrop` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof FileDrop<"Picked" | "Rejected">>,
  Parameters<typeof UiFileDrop<"Picked" | "Rejected">>
> = true;

// What it returns is what `FileDrop` returns.
export const sameResult: Same<
  ReturnType<typeof FileDrop<"Picked" | "Rejected">>,
  ReturnType<typeof UiFileDrop<"Picked" | "Rejected">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof FileDrop.restyle>>,
  Parameters<typeof UiFileDrop>
> = true;

export const byState = FileDrop.restyle({
  root: (state) => state.dragOver && styles.round,
  trigger: (state) => state.disabled && styles.wide,
});
