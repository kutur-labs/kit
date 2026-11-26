// expect: "@effect/ui-kit sets visibility inline on this part. It hides this part until it has measured the viewport. Fade the scrollbar with opacity."
import { ScrollArea } from "@effect/ui-kit";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { visibility: "visible" } });

export const x = ScrollAreaStyle.styled(ScrollArea, { thumb: s.style });
