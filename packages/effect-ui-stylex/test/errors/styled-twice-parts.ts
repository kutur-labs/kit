// expect: "styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."
import { Switch } from "@effect/ui-kit";
import { SwitchStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

const Base = SwitchStyle.styled(Switch, { root: s.inline });

export const x = SwitchStyle.styled(Base, { thumb: s.base });
