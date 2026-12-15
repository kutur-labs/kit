import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";

export const stack = Look.make({
  display: "flex",
  flexDirection: "column",
  gap: { rest: "0.5rem", [Cond.minWidth("48rem")]: "1rem" },
});
