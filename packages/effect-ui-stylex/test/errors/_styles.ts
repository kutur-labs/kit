import * as stylex from "@stylexjs/stylex";

import { tokens } from "./_tokens.stylex.ts";

export const s = stylex.create({
  base: { padding: 16 },
  inline: { paddingInline: 8 },
  tinted: { [tokens.surface]: "black" },
  inverted: { [tokens.surface]: "black", pointerEvents: "auto" },
  open: { fontWeight: 700 },
  clickable: { pointerEvents: "auto" },
  selectable: { userSelect: "text" },
  pinned: { position: "fixed" },
  tilt: (deg: number) => ({ rotate: `${deg}deg` }),
});
