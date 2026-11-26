// expect: "@effect/ui-kit sets paddingBlockEnd and paddingBlockStart inline on this part, and padding overlaps what it sets. Its block padding stands in for the items that are not rendered. Pad the viewport or the items."
import { VirtualList } from "@effect/ui-kit";
import { VirtualListStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { padding: 8 } });

export const x = VirtualListStyle.styled(VirtualList, { list: s.style });
