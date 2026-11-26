// expect: "@effect/ui-kit sets top inline on this part. It pins this part along the root's edge, at the end for a vertical scrollbar and at the bottom for a horizontal one, and takes the drags on it. Set its width or height by the orientation in state, its padding and its look."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { top: 8 } });

export const x = ScrollAreaStyle.styled(ScrollArea, { scrollbar: s.style });
