// A caller's style module: a look of its own, and an override for the button's contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { root } from "./button.css.ts";

export const toolbar = Look.make({ display: "flex", gap: "0.5rem" });

/** An override is held to the button's contract where it is written. */
export const corner = Part.override(
  root,
  Look.make({ position: "absolute", insetInlineEnd: "1rem" }),
);
