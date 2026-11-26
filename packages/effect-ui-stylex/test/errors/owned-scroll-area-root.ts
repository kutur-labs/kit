// expect: "@effect/ui-kit sets position inline on this part. It makes this part what the scrollbars and the corner are placed against. Size the root and style its border and background."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { position: "sticky" } });

export const x = ScrollAreaStyle.styled(ScrollArea, { root: s.style });
