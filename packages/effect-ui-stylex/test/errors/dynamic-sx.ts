// expect: "Pass static styles only. For a runtime value, set a custom property with .style({ '--x': value }) on the element and read it with var(--x) in a static style."
import { sx } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = sx(s.tilt(3));
