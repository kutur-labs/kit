// A style module of the app: a region with two themes. A theme is a look, so it merges with the
// region's own.

import { space } from "@kutur-kit/effect-ui/tokens";
import * as Look from "@kutur-kit/strict-css/Look";

import { roomy, soft } from "../app/theme.css.ts";

export const region = Look.mergeAll(
  soft,
  roomy,
  Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 }),
);
