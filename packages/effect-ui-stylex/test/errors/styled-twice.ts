// expect: "styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."
import { Button } from "@effect/ui-kit";
import { ButtonStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

const Base = ButtonStyle.styled(Button, { root: s.inline });

export const x = ButtonStyle.styled(Base, { root: s.base });
