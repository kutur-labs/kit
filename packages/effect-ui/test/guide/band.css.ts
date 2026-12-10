// A style module of the app: a region of the dark scheme, as a surface of the package's ground.
// The ground's fill and ink answer forced colors, so the surface's do too.

import { forced } from "@kutur-kit/effect-ui/conds";
import { ground } from "@kutur-kit/effect-ui/tokens";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Surface from "@kutur-kit/strict-css/Surface";

export const band = Surface.make(ground, {
  name: "band",
  fill: { rest: "#14101f", [forced]: Css.system("Canvas") },
  ink: { rest: "#f4f2ff", [forced]: Css.system("CanvasText") },
  scheme: "dark",
});
