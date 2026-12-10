// A style module: the looks of the page in surfaces.ts.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

import { forced } from "../../src/design/conds.css.ts";
import { surface } from "../../src/design/looks.css.ts";
import { color, ground, space } from "../../src/design/tokens.css.ts";

export const page = Look.make({
  display: "grid",
  gap: space.x6,
  paddingBlock: space.x6,
  paddingInline: space.x6,
});

const panel = Look.make({
  display: "grid",
  gap: space.x4,
  paddingBlock: space.x4,
  paddingInline: space.x4,
});

export const card = Look.merge(surface.card, panel);

export const raised = Look.merge(surface.raised, panel);

/** A surface of the app's own: it names the fill it paints, which a focus ring's gap reads. */
export const band = Look.merge(
  Token.theme(ground, { fill: { rest: color.bgHover, [forced]: Css.system("Canvas") } }),
  Look.make({ paddingBlock: space.x3, paddingInline: space.x3, backgroundColor: color.bgHover }),
);
