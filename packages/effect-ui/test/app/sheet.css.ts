// A style module: another anatomy from a Dialog's elements, as overrides of each. A panel that
// rises from the page's end over a blurred page.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { backdrop, popup, viewport } from "../../src/components/dialog.css.ts";
import { moves, time } from "../../src/design/tokens.css.ts";

export const blur = Part.override(
  Recipe.part(backdrop),
  Look.make({ backdropFilter: Css.filter({ blur: "6px" }) }),
);

export const bottom = Part.override(
  Recipe.part(viewport),
  Look.make({
    alignItems: "end",
    justifyItems: "center",
    paddingBlock: 0,
    paddingInline: 0,
  }),
);

const popupPart = Recipe.part(popup);

// The sheet slides where the dialog grows.
const sheet = Look.merge(
  Look.make({ maxInlineSize: "none", borderEndStartRadius: 0, borderEndEndRadius: 0 }),
  Motion.transitions(Motion.move("translate", moves.slow, time.out)),
);

/** The sheet at rest. */
export const rested = Part.override(popupPart, sheet);

/** The sheet on its first frame and on its way out: below the page's end, whole and opaque. */
export const below = Part.override(
  popupPart,
  Look.merge(sheet, Look.make({ translate: Css.xy(0, "100%"), scale: "none", opacity: 1 })),
);
