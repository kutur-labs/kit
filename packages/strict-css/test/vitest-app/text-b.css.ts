// A token group labelled `text`, as text-a.css.ts labels another, with another default.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

const text = Token.vars("text", { quiet: "#b2b2b2" });

export const quietEdge = Look.make({ borderColor: text.quiet });
