// expect: "@effect/ui-kit sets userSelect inline on this part. pointerEvents is set only while the dialog is closed or closing, so a class value would apply only while it is open. Style the backdrop's color and opacity."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, { backdrop: s.selectable });
