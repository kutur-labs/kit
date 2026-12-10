// A style module: the looks of the page in surfaces.ts.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Surface from "@kutur-kit/strict-css/Surface";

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

/** A surface of the app's own: the fill it paints is what a focus ring's gap reads. */
export const band = Look.merge(
  Surface.make(ground, {
    name: "band",
    fill: { rest: color.bgHover, [forced]: Css.system("Canvas") },
    ink: { rest: color.fg, [forced]: Css.system("CanvasText") },
  }),
  Look.make({ paddingBlock: space.x3, paddingInline: space.x3 }),
);

/**
 * A region of the dark scheme. `<html>` holds the scheme the user chose (theme.css.ts), the
 * light one among them, and lies on no region: the build reads it on its ground alone.
 */
export const night = Look.merge(
  Surface.make(ground, {
    name: "night",
    fill: { rest: "#0b1220", [forced]: Css.system("Canvas") },
    ink: { rest: "#e5e7eb", [forced]: Css.system("CanvasText") },
    scheme: "dark",
  }),
  Look.make({ paddingBlock: space.x3, paddingInline: space.x3 }),
);
