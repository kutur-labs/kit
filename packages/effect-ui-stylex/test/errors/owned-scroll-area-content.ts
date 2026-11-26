// expect: "@effect/ui-kit sets minWidth inline on this part. It keeps this part as wide as what it holds, so the viewport scrolls sideways. Style its padding and lay out its children."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { minWidth: 0 } });

export const x = ScrollAreaStyle.styled(ScrollArea, { content: s.style });
