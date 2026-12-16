import { expect, it } from "vitest";

import { badge as first } from "./badge-a.css.ts";
import { badge as second } from "./badge-b.css.ts";

it("imports two surfaces of one label from two modules, each its own", () => {
  expect(first).not.toEqual(second);
});
