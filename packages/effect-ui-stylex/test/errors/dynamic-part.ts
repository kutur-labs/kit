// expect: "Pass a static style: a part's styles become classes only. For a runtime value, set a custom property with .style({ '--x': value }) on the builder you pass to the part and read it with var(--x) in the part's styles; @effect/ui-kit adds its own declarations after yours."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, { popup: s.tilt(3) });
