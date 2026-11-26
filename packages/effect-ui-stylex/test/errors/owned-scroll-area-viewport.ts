// expect: "@effect/ui-kit sets overflow and scrollbarWidth inline on this part, and overflowY overlaps what it sets. It makes this part scroll on both axes and hides the browser's scrollbars; an axis whose content fits does not scroll. Give the viewport a size and draw the scrollbars with the scrollbar part."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { overflowY: "auto" } });

export const x = ScrollAreaStyle.styled(ScrollArea, { viewport: s.style });
