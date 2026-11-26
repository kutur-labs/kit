// expect: "@effect/ui-kit's mount sets height and maxHeight inline on this part in the browser, and maxBlockSize overlaps what it sets. It sizes this part to the list and the room in the viewport while the popup is laid over the trigger. Set minHeight here for the least room the popup accepts, and maxHeight on the popup."
import { Select } from "@effect/ui-kit";
import { SelectStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ capped: { maxBlockSize: "50vh" } });

export const x = SelectStyle.styled(Select, { positioner: s.capped });
