// The token groups carry plain labels. A group's id is its label and a hash of its definition as
// written, so an app's group of a label used here, with other tokens or defaults, is a group of
// its own: no prefix keeps the two apart.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { expect, it } from "vitest";

import "../src/components/range-calendar.css.ts";
import { ground, palette, tone } from "../src/design/tokens.css.ts";

const said = (make: () => object): string => {
  try {
    make();

    return "nothing";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

// The custom property a look reads, from its rule.
const customOf = (look: Look.Any): string => /var\((--x\w+)\)/.exec(Sheet.css(look))?.[1] ?? "none";

it("leaves an app its own group of the labels palette and tone, read apart from the library's", () => {
  const own = Token.vars("palette", { fg: "#000001" });
  const ownTone = Token.vars("tone", { base: "#000002" });

  expect(customOf(Look.make({ color: own.fg }))).not.toBe(
    customOf(Look.make({ color: palette.fg })),
  );
  expect(customOf(Look.make({ color: ownTone.base }))).not.toBe(
    customOf(Look.make({ color: tone.base })),
  );
  // A theme of the app's palette sets the app's fg alone.
  expect(Sheet.css(Token.theme(own, { fg: "#000003" }))).toContain(
    `${customOf(Look.make({ color: own.fg }))}:#000003`,
  );
});

// The types tell the app's palette from the library's by their tokens and the types of their
// defaults (`Token.Group.Identity`): this file is type-checked, and a theme of the library's
// palette that reads the app's was "accent reads itself" (round tokens1).
it("themes the library's palette from an app's palette of the label", () => {
  const brand = Token.vars("palette", {
    accent: Css.lightDark("#0b6b3a", "#3ddc84"),
    onAccent: Css.lightDark("#ffffff", "#04210f"),
  });

  const themed = Token.theme(palette, { accent: brand.accent, onAccent: brand.onAccent });

  expect(Sheet.css(themed)).toContain(
    `${customOf(Look.make({ color: palette.accent }))}:var(${customOf(Look.make({ color: brand.accent }))})`,
  );
});

const sources = readdirSync(path.join(import.meta.dirname, "../src"), {
  recursive: true,
  encoding: "utf8",
})
  .filter((file) => file.endsWith(".ts"))
  .map((file) => readFileSync(path.join(import.meta.dirname, "../src", file), "utf8"));

// Every group a module of the package makes, read from the sources: a group added later is read
// as these are.
const groups = sources.flatMap((source) =>
  [...source.matchAll(/(?:Token\.(?:vars|consts|local)|Surface\.ground)\(\s*"([^"]*)"/g)].map(
    (match) => match[1] ?? "",
  ),
);

it("labels its groups by what they are, with no prefix of the package", () => {
  expect(groups).toEqual(
    expect.arrayContaining([
      "palette",
      "corners",
      "scale",
      "type",
      "tone",
      "box",
      "device",
      "layers",
      "focusColor",
      "ground",
    ]),
  );
  expect(groups.filter((label) => label.startsWith("effectUi"))).toEqual([]);
});

// range-calendar.css.ts makes the library's band. A surface's id is the build's hash of its
// definition, so an app's own `band` of other colors is another surface: no prefix is needed.
it("leaves an app its own surface of the word band", () => {
  expect(said(() => Surface.make(ground, { label: "band", fill: "#000001", ink: "#ffffff" }))).toBe(
    "nothing",
  );
});
