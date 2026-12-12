// Refused: tint-a.css.ts's group written again, under another label.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

// Imported first, so the copy is the second however the test files are ordered.
import "./tint-a.css.ts";

const hue = Token.vars("hue", { quiet: "#c3c3c3" });

export const hueEdge = Look.make({ borderColor: hue.quiet });
