// The token groups are named with the package's prefix. A group's name is the page's, shared by
// every style module of a build: an app that makes a group of the same word as a group here has
// a group of its own, and one of the same name is refused as two contents of one name.
import * as Token from "@kutur-kit/strict-css/Token";
import { expect, it } from "vitest";

import { palette } from "../src/design/tokens.css.ts";

const said = (make: () => object): string => {
  try {
    make();

    return "nothing";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

it("leaves an app its own group of the words palette, tone and box", () => {
  expect(palette.bg).toBeDefined();
  expect(said(() => Token.vars("palette", { bg: "#000001" }))).toBe("nothing");
  expect(said(() => Token.vars("tone", { base: "#000001" }))).toBe("nothing");
  expect(said(() => Token.vars("box", { height: "1rem" }))).toBe("nothing");
});

it("refuses a group of the package's own name with other contents", () => {
  expect(said(() => Token.vars("effectUiPalette", { bg: "#000001" }))).toContain(
    "Two contents are named the token effectUiPalette.bg",
  );
});
