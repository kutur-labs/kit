// expect: "@effect/ui-kit's mount sets transform inline on this part in the browser. It moves this part along the scrollbar as the viewport scrolls. For an effect of your own, use translate, scale or rotate."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { transform: "scale(1.2)" } });

export const x = ScrollAreaStyle.styled(ScrollArea, { thumb: s.style });
