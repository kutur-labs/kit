// expect: "These styles have a type annotation, which hides the properties they set from this component's checks. Write satisfies instead of the annotation, and pass the styles to styled where they are written."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

const look: DialogStyle.Styles = { popup: s.base };

export const x = DialogStyle.styled(Dialog, look);
