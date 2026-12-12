// A library as it is before `strict-css build`: JavaScript style modules that import the
// authoring modules, in the `dist` of a package an app has installed. It exports a contract, a
// token group and a helper beside its recipe, for an app's style modules to read.
import path from "node:path";

const tokens = `import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

export const hue = Token.vars("libraryHue", { fg: "#445566" });

export const ground = Surface.ground("libraryGround", { fill: "#ffffff", ink: "#445566" });
`;

const helpers = `import * as Css from "@kutur-kit/strict-css/Css";

import { hue } from "./tokens.css.js";

export const faded = (share) => Css.mix(hue.fg, share, "#ffffff");
`;

const badge = `import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { hue } from "./tokens.css.js";

const facts = Part.facts({ states: { on: true } });

export const part = Part.make("part", facts, { deny: ["display"] });

export const badge = Recipe.make(part, {
  base: Look.make({
    color: { rest: hue.fg, [facts.states.on]: "#000009" },
    display: "inline-flex",
  }),
});
`;

const unused = `import * as Look from "@kutur-kit/strict-css/Look";

export const spinner = Look.make({ cursor: "grab" });
`;

/** The files of the library, by path from an app's root. */
export const library = (name: string) => {
  const root = path.join("node_modules", name);

  return {
    [path.join(root, "package.json")]: JSON.stringify({
      name,
      version: "1.0.0",
      type: "module",
      exports: {
        ".": "./dist/index.js",
        // A contract is handed on by a style module alone: an app's style module imports it here.
        "./parts": "./dist/badge.css.js",
        "./tokens": "./dist/tokens.css.js",
        "./helpers": "./dist/helpers.js",
        "./package.json": "./package.json",
      },
    }),
    [path.join(root, "dist/helpers.js")]: helpers,
    [path.join(root, "dist/index.js")]: `export { badge } from "./badge.css.js";\n`,
    [path.join(root, "dist/tokens.css.js")]: tokens,
    [path.join(root, "dist/badge.css.js")]: badge,
    [path.join(root, "dist/badge.css.js.map")]: "{}",
    [path.join(root, "dist/unused.css.js")]: unused,
  };
};

/**
 * An app's server entry that hands a test the library's recipe, a look of its own and what its
 * style module made of the library's contract, token and helper.
 */
export const consumer = (
  name: string,
): string => `import { make } from "@kutur-kit/strict-css/Drawing";
import { badge } from ${JSON.stringify(name)};
import { card } from "./page.css.ts";
import { hidden, moved, tinted } from "./tinted.css.ts";

export { href } from "virtual:strict-css";

// \`make\` is the bundle's own: a compiled module marks its looks and recipes in the copy of the
// package the bundle holds, and that copy draws them.
export const held = { badge, card, tinted, moved, hidden, make };
`;

/**
 * An app's style module that reads the library's token, themes it, calls its helper and makes an
 * override for its contract, which only a build that runs the library's authored modules can.
 */
export const tinted = (
  name: string,
): string => `import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { part } from ${JSON.stringify(`${name}/parts`)};
import { faded } from ${JSON.stringify(`${name}/helpers`)};
import { hue } from ${JSON.stringify(`${name}/tokens`)};

export const tinted = Look.merge(
  Token.theme(hue, { fg: "#000001" }),
  Look.merge(Surface.decor({ fill: faded(20) }), Look.make({ columnRuleColor: hue.fg })),
);

/**
 * The library's contract leaves opacity to a caller. The build reads an override as an element of
 * its own, so an opacity between 0 and 1 is refused there (S4, S12).
 */
export const moved = Part.override(part, Look.make({ opacity: 1 }));

/** Made for a contract that allows display, which the library's refuses. */
export const hidden = Part.override(Part.make("hidden", Part.noFacts, {}), Look.make({ display: "none" }));
`;
