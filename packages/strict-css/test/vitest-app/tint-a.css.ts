// A token group that tint-copy.css.ts writes again under another label. Apart from text-a.css.ts,
// so text.test.ts reads no module of the refused pair: Vitest's server refuses both while the copy
// stands.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

const tint = Token.vars("tint", { quiet: "#c3c3c3" });

export const tintEdge = Look.make({ borderColor: tint.quiet });
