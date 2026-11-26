// expect: "@effect/ui-kit sets pointerEvents inline on this part. The backdrop covers the page, or the popup's containing block with topLayer: false, and lets presses through while the popup is closed. Style its color and opacity."
import { Combobox } from "@effect/ui-kit";
import { ComboboxStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = ComboboxStyle.styled(Combobox, { backdrop: s.clickable });
