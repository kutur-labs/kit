// expect: "@effect/ui-kit sets paddingBlockEnd and paddingBlockStart inline on this part, and paddingInline shares a shorthand with what it sets, so this part cannot set it either. Its block padding stands in for the items that are not rendered. Pad the viewport or the items."
import { VirtualList } from "@effect/ui-kit";
import { VirtualListStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

// `padding` sets the inline padding and the block padding that @effect/ui-kit writes, and a
// family owns a shorthand's whole group, so the inline padding is rejected though it overlaps
// nothing written.
const s = stylex.create({ style: { paddingInline: 8 } });

export const x = VirtualListStyle.styled(VirtualList, { list: s.style });
