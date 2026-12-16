// A token group labelled `text`, as text-b.css.ts labels another: two groups, each its own.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

const text = Token.vars("text", { quiet: "#a1a1a1" });

export const quietEdge = Look.make({ borderColor: text.quiet });
