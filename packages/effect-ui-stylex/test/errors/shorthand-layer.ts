// expect: "An earlier styles object sets paddingInline on this part, which StyleX applies over padding whatever the order. Set paddingInline in this styles object too."
import { Button } from "@effect/ui-kit";
import { ButtonStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = ButtonStyle.styled(Button, { root: s.inline }, { root: s.base });
