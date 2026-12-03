// A tone of the app's own: two declarations, and every variant draws with them, hover included.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { tone } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  violet: {
    [tone.base]: "light-dark(#7c3aed, #a78bfa)",
    [tone.on]: "light-dark(#ffffff, #0a0a0a)",
  },
});

export const Upgrade = <Msg>(h: Html.H<Msg>, pressed: Msg) =>
  Button(h, { variant: "soft", style: s.violet, onPress: pressed }).children("Upgrade");
