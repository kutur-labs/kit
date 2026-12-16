import { expect, it } from "vitest";

import { theme } from "./mixed.css.ts";

it("is not reached", () => {
  expect(theme).toBeDefined();
});
