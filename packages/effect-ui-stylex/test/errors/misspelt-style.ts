// expect: Property 'opn' does not exist on type
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, { popup: [s.base, s.opn] });
