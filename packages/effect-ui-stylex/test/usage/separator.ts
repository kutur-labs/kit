// Separator: a hairline between two parts of a page, or, vertical, of a row. It sets no margin:
// the room around it is its container's.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Separator } from "@kutur-kit/effect-ui-stylex/separator";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ row: { display: "flex", alignItems: "center", gap: space.x2 } });

export const Account = <Msg>(h: Html.H<Msg>, on: Readonly<{ signedOut: Msg }>) =>
  h.div
    .attrs(stylex.attrs(s.row))
    .children(
      h.span.children("ada@example.com"),
      Separator(h, { props: { orientation: "vertical" } }),
      Button(h, { variant: "ghost", size: "sm", onPress: on.signedOut }).children("Sign out"),
    );
