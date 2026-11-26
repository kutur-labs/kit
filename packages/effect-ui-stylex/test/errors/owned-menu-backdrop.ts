// expect: "@effect/ui-kit sets position inline on this part. The backdrop covers the page, or the menu's containing block with topLayer: false, and lets presses through while the menu is closed or open by hover. Style its color and opacity."
import { Menu } from "@effect/ui-kit";
import { MenuStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = MenuStyle.styled(Menu, { backdrop: s.pinned });
