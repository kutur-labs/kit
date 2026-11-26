// expect: "@effect/ui-kit sets marginBlockStart inline on this part. It is set only on an item rendered apart from the others, in place of the items between, so a class value would apply to every other item. Space the items with gap on the list."
import { VirtualList } from "@effect/ui-kit";
import { VirtualListStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { marginBlockStart: 4 } });

export const x = VirtualListStyle.styled(VirtualList, { item: s.style });
