// The theme's ToastProvider as an app uses it.
import type { Same } from "./same.ts";
import type { ToastProvider as UiToastProvider } from "@effect/ui-kit";
import type { ToastStyle } from "@kutur-kit/effect-ui-stylex";

import { ToastProvider } from "@kutur-kit/effect-ui-stylex-theme/toast";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  top: { insetBlockStart: "1rem", insetBlockEnd: "auto" },
  loud: { fontWeight: 700 },
  hidden: { opacity: 0 },
});

// The themed function takes what `ToastProvider` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof ToastProvider<"Dismissed">>,
  Parameters<typeof UiToastProvider<"Dismissed">>
> = true;

// A layer kept apart from the call, with state functions on its parts.
const layer = {
  viewport: styles.top,
  title: (state) => state.type === "success" && styles.loud,
  content: (state) => state.behind && !state.expanded && styles.hidden,
} satisfies ToastStyle.Styles;

export const restyled = ToastProvider.restyle(layer);
