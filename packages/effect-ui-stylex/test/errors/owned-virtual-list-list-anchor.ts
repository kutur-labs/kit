// expect: "@effect/ui-kit sets overflowAnchor inline on this part. It keeps what the viewport shows in place itself as the items around it change size, which the browser's own scroll anchoring would do a second time. Set where the list holds its place with the followEnd and contentAlignment props."
import { VirtualList } from "@effect/ui-kit";
import { VirtualListStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ style: { overflowAnchor: "auto" } });

export const x = VirtualListStyle.styled(VirtualList, { list: s.style });
