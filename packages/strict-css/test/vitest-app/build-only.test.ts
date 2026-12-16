// Refused: a token exists while styles are built, and the compiled module has none.
import { expect, it } from "vitest";

import { ink } from "./looks.css.ts";

it("is not reached", () => {
  expect(ink).toBeDefined();
});
