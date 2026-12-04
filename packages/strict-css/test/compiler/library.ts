// A library as it is before `strict-css build`: JavaScript style modules that import the
// authoring modules, in the `dist` of a package an app has installed. It exports a token group
// and a helper beside its looks, for an app's style modules to read.
import path from "node:path";

const tokens = `import * as Token from "@kutur-kit/strict-css/Token";

export const hue = Token.vars("libraryHue", { fg: "#445566" });
`;

const helpers = `import * as Css from "@kutur-kit/strict-css/Css";

import { hue } from "./tokens.css.js";

export const faded = (share) => Css.mix(hue.fg, share, "#ffffff");
`;

const badge = `import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { hue } from "./tokens.css.js";

export const badge = Look.make({
  color: [hue.fg, Cond.state("on")("#000009")],
  display: "inline-flex",
});

export const part = Part.deny(Part.facts({ states: { on: true } }), ["display"]);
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
        "./tokens": "./dist/tokens.css.js",
        "./helpers": "./dist/helpers.js",
        "./package.json": "./package.json",
      },
    }),
    [path.join(root, "dist/helpers.js")]: helpers,
    [path.join(root, "dist/index.js")]: `export { badge, part } from "./badge.css.js";\n`,
    [path.join(root, "dist/tokens.css.js")]: tokens,
    [path.join(root, "dist/badge.css.js")]: badge,
    [path.join(root, "dist/badge.css.js.map")]: "{}",
    [path.join(root, "dist/unused.css.js")]: unused,
  };
};

/**
 * An app's server entry that hands a test the library's exports, two looks of its own and one
 * its style module made of the library's token and helper.
 */
export const consumer = (
  name: string,
): string => `import { badge, part } from ${JSON.stringify(name)};
import { card, indented } from "./page.css.ts";
import { tinted } from "./tinted.css.ts";

export { href } from "virtual:strict-css";

export const held = { badge, part, card, indented, tinted };
`;

/** An app's style module that reads the library's token, themes it and calls its helper. */
export const tinted = (name: string): string => `import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";
import { faded } from ${JSON.stringify(`${name}/helpers`)};
import { hue } from ${JSON.stringify(`${name}/tokens`)};

export const tinted = Look.all(
  Token.theme(hue, { fg: "#000001" }),
  Look.make({ outlineColor: hue.fg, backgroundColor: faded(20) }),
);
`;
