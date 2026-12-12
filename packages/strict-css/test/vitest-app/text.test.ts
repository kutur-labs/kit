import * as Sheet from "@kutur-kit/strict-css/Sheet";
import { expect, it } from "vitest";

import { quietEdge as first } from "./text-a.css.ts";
import { quietEdge as second } from "./text-b.css.ts";

it("imports looks of two groups of one label from two modules, each its own", () => {
  const css = Sheet.css();

  expect(first).not.toEqual(second);
  expect(css).toMatch(/--x\w{6}:#a1a1a1/);
  expect(css).toMatch(/--x\w{6}:#b2b2b2/);
});
