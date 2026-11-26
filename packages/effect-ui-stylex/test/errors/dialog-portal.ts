// expect: "@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop, viewport and popup."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, { portal: s.base });
