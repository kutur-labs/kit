import type { Html } from "@effect/ui/html";

import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { color, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

/** `System` follows the operating system through the stylesheet's `color-scheme: light dark`. */
export const Scheme = Schema.Literals(["System", "Light", "Dark"]);

export type Scheme = typeof Scheme.Type;

/**
 * The value of `data-scheme` on `<html>` for a scheme, which src/styles.css turns into
 * `color-scheme`; none for the system's. The theme's tokens are `light-dark()` pairs, so the page
 * and what the top layer holds follow at once.
 */
export const schemeData = {
  System: undefined,
  Light: "light",
  Dark: "dark",
} satisfies Record<Scheme, "light" | "dark" | undefined>;

const styles = stylex.create({
  group: { display: "flex", gap: space.xs },
  // The pressed scheme keeps the fill a quiet button shows under the pointer, and an edge in the
  // accent, which forced colors keep as Highlight.
  pressed: { borderColor: color.accent, backgroundColor: color.subtle, color: color.text },
});

const Choice = Button.restyle(Button.quiet);

/** A button per scheme, the chosen one pressed. `onChoose` builds the message a press sends. */
export const schemeSwitch = <Msg>(
  h: Html.H<Msg>,
  chosen: Scheme,
  onChoose: (scheme: Scheme) => Msg,
) =>
  h.div
    .attr("role", "group")
    .attr("aria-label", "Color scheme")
    .class(sx(styles.group))
    .children(
      Scheme.literals.map((scheme) =>
        Choice(h, { element: h.button.key(scheme), onPress: onChoose(scheme) })
          .attr("aria-pressed", scheme === chosen ? "true" : "false")
          .class(sx(scheme === chosen && styles.pressed))
          .children(scheme),
      ),
    );
