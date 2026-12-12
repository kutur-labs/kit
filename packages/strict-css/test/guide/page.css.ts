// A caller's style module: a look of its own, and an override for the button's contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { root } from "./button.css.ts";
import { ground } from "./tokens.css.ts";

export const toolbar = Look.make({ display: "flex", gap: "0.5rem" });

/**
 * An override is held to the button's contract where it is written. The build reads it over
 * every row of the button's recipe: a box taken out of the flow names what it lies on.
 */
export const corner = Part.override(
  root,
  Look.make({ on: [ground], position: "absolute", insetInlineEnd: "1rem" }),
);
