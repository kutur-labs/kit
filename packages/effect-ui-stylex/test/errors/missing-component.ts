// expect: Object literal may only specify known properties, and 'popup' does not exist in type 'Headless<
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled({ popup: s.base });
