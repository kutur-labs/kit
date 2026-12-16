import { expect, it } from "vitest";

import { dimmed } from "./inactive.css.ts";

it("is not reached", () => {
  expect(dimmed).toBeDefined();
});
