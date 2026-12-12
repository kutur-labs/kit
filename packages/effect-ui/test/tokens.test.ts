// The token groups carry plain labels. A group's id is its label and a hash of its definition as
// written, so an app's group of a label used here, with other tokens or defaults, is a group of
// its own: no prefix keeps the two apart.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { expect, it } from "vitest";

import { button } from "../src/components/button.css.ts";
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

// An app's tone of the library's shape, read from the app's own palette: two groups to the types,
// as a token's identity holds the identity of the palette its default reads (round tokens2: both
// tones were `{ base: "--palette.fg"; on: "--palette.bg" }`, and the theme "base reads itself").
it("themes the library's tone from an app's tone that reads the app's palette", () => {
  const brandPalette = Token.vars("palette", { fg: "#3b0764", bg: "#faf5ff" });
  const brandTone = Token.vars("tone", { base: brandPalette.fg, on: brandPalette.bg });

  const themed = Token.theme(tone, { base: brandTone.base, on: brandTone.on });

  // The library's tone.base is the app's tone.base, whose fallback is the app's palette.fg.
  expect(Sheet.css(themed)).toContain(`,var(${customOf(Look.make({ color: brandPalette.fg }))}))`);
});

// An app's palette of the library's seven names, each a `Css.lightDark` pair: the pairs are in the
// types (`Css.LightDark`), so the two palettes are two groups there too (round tokens2: seven
// "reads itself").
it("themes the library's palette from an app's palette of its names", () => {
  const brand = Token.vars("palette", {
    bg: Css.lightDark("#fbfaf7", "#0b0b0c"),
    fg: Css.lightDark("#1b1b1b", "#eeeeee"),
    accent: Css.lightDark("#0b6b3a", "#3ddc84"),
    onAccent: Css.lightDark("#ffffff", "#04210f"),
    danger: Css.lightDark("#b3261e", "#ff6b6b"),
    onDanger: Css.lightDark("#ffffff", "#2a0000"),
    shadow: Css.lightDark(Css.rgb(0, 0, 0, 0.12), Css.rgb(0, 0, 0, 0.6)),
  });

  const themed = Token.theme(palette, {
    bg: brand.bg,
    fg: brand.fg,
    accent: brand.accent,
    onAccent: brand.onAccent,
    danger: brand.danger,
    onDanger: brand.onDanger,
    shadow: brand.shadow,
  });

  expect(Sheet.css(themed)).toContain(
    `${customOf(Look.make({ color: palette.bg }))}:var(${customOf(Look.make({ color: brand.bg }))})`,
  );
});

// The button's contract lists the library's tone: an override that themes an app's own tone is
// refused by the types and when the module runs, with a sentence that names both (round tokens2:
// the types passed it by the label).
it("refuses an override of the button that themes an app's own tone", () => {
  const ownTone = Token.vars("tone", { base: "#5b21b6", on: "#ffffff" });

  expect(
    said(() =>
      // @ts-expect-error -- the contract lists the library's tone, and this themes another group
      Part.override(Recipe.part(button), Token.theme(ownTone, { base: "#4c1d95" })),
    ),
  ).toMatch(
    /^Part\.override: a look that sets --tone\.base is not taken\. This contract refuses these keys\. It lists the tone made in src\/design\/tokens\.css\.ts, and the look themes the tone made in test\/tokens\.test\.ts, another group of that label: theme the one the contract lists\.$/,
  );
  expect(
    said(() => Part.override(Recipe.part(button), Token.theme(tone, { base: "#4c1d95" }))),
  ).toBe("nothing");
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
