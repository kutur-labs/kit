// A style module of the app: a region of the dark scheme, as a surface of the package's ground.
// Under forced colors the browser draws it in the user's Canvas and CanvasText.

import { ground } from "@kutur-kit/effect-ui/tokens";
import * as Surface from "@kutur-kit/strict-css/Surface";

export const band = Surface.make(ground, {
  label: "band",
  fill: "#14101f",
  ink: "#f4f2ff",
  scheme: "dark",
});
