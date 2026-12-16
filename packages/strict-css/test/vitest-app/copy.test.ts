import { expect, it } from "vitest";

import { badge } from "./badge-a.css.ts";
import { panel } from "./copy.css.ts";

it("is not reached", () => {
  expect([badge, panel]).toBeDefined();
});
