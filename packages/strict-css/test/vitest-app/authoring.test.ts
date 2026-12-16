import { expect, it } from "vitest";

import { loud } from "./made.ts";

it("is not reached", () => {
  expect(loud).toBeDefined();
});
