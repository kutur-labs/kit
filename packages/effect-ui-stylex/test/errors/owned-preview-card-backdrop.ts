// expect: "@effect/ui-kit sets pointerEvents inline on this part. A preview card's backdrop never takes a press. Style the backdrop's color and opacity."
import { PreviewCard } from "@effect/ui-kit";
import { PreviewCardStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = PreviewCardStyle.styled(PreviewCard, { backdrop: s.clickable });
