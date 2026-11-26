// expect: "@effect/ui-kit resets the portal's <div> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop and popup."
import { PreviewCard } from "@effect/ui-kit";
import { PreviewCardStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PreviewCardStyle.styled(PreviewCard, { portal: s.base });
