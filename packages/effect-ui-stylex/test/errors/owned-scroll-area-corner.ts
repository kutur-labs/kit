// expect: "@effect/ui-kit sets width inline on this part. It places this part where the two scrollbars meet and sizes it to them. Style its background."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { width: 12 } });

export const x = ScrollAreaStyle.styled(ScrollArea, { corner: s.style });
