// expect: "panel names no part, so its styles would reach no element. Write backdrop, close, description, popup, title, trigger or viewport."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, { popup: s.base, panel: s.open });
