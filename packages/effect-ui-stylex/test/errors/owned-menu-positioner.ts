// expect: "@effect/ui-kit sets pointerEvents inline on this part. It is set while the menu is closed and for its first frame open, and @effect/ui-kit's mount sets it on a submenu the pointer is crossing to, so a class value would apply only in between. Style the popup."
import { Menu } from "@effect/ui-kit";
import { MenuStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = MenuStyle.styled(Menu, { positioner: s.clickable });
