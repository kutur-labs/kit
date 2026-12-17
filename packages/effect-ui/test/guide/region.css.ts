// A style module of the app: a region with two themes. A theme is a look, so it merges with the
// region's own.

import * as Look from "@kutur-kit/strict-css/Look";
import { space } from "@kutur-kit/ui/tokens";

import { roomy, soft } from "../app/theme.css.ts";

export const region = Look.merge(
  soft,
  roomy,
  Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 }),
);
