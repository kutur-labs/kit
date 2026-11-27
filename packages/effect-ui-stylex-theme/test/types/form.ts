// The theme's Form as an app uses it.
import type { Same } from "./same.ts";
import type { Form as UiForm } from "@effect/ui-kit";

import { Form } from "@kutur-kit/effect-ui-stylex-theme/form";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `Form` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Form<"Submitted">>,
  Parameters<typeof UiForm<"Submitted">>
> = true;

// What it returns is what `Form` returns.
export const sameResult: Same<
  ReturnType<typeof Form<"Submitted">>,
  ReturnType<typeof UiForm<"Submitted">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof Form.restyle>>,
  Parameters<typeof UiForm>
> = true;

export const byState = Form.restyle({ root: styles.wide });
