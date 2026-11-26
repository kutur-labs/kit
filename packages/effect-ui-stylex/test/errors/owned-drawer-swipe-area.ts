// expect: "@effect/ui-kit sets pointerEvents inline on this part. pointerEvents is set only while the area is disabled or the drawer is open, so a class value would apply only in the other states. Place the area along an edge of the screen and give it a size."
import { Drawer } from "@effect/ui-kit";
import { DrawerStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DrawerStyle.styled(Drawer, { swipeArea: s.clickable });
