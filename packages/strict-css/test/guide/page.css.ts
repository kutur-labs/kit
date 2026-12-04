// A style module of the page's own: the looks a caller passes to a component are made here too.
import * as Look from "@kutur-kit/strict-css/Look";

export const list = Look.make({ display: "grid", rowGap: "1rem", paddingBlock: "2rem" });

export const wide = Look.make({ maxInlineSize: "30rem" });
