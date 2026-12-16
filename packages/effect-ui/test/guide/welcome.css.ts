// A style module of the app: the looks of its first page. Tokens are read here, where styles
// are made, and a view imports the looks.

import { space } from "@kutur-kit/effect-ui/tokens";
import * as Look from "@kutur-kit/strict-css/Look";

export const page = Look.make({
  display: "grid",
  gap: space.x4,
  maxInlineSize: "20rem",
  paddingBlock: space.x8,
  paddingInline: space.x6,
});
