import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { crossing } from "../src/effect-ui-stylex/layers.ts";
import { libraryFile } from "../src/effect-ui-stylex/subpath.ts";
import plugin from "../src/plugin.ts";

type Case = Readonly<{
  file: string;
  // The file's text, with `<root>` for the checkout's absolute path.
  code: string;
  // `<rule>/<messageId>`, one for each report.
  errors: ReadonlyArray<string>;
  // Text the file's messages must contain.
  messages?: ReadonlyArray<string>;
}>;

const library = "packages/effect-ui-stylex";

// A checkout: the library laid out in layers, a second package laid out the same, and an app.
const cases: ReadonlyArray<Case> = [
  {
    file: `${library}/src/mechanism/vite.ts`,
    code: `import type { Plugin } from "vite";
import { existsSync } from "node:fs";
import { devStylesheets } from "./internal/dev-stylesheets.ts";
import type { Style } from "./style.ts";
import type { Finding } from "@kutur-kit/effect-ui-stylex/vite";

export const used = [existsSync, devStylesheets] satisfies ReadonlyArray<Plugin | Style | Finding>;
`,
    errors: [],
  },
  {
    file: `${library}/src/mechanism/audit.ts`,
    code: `// A type is a look the mechanism would know, as a value is.
import type { Tone } from "../design/looks.ts";
import { Button } from "../components/button.ts";
import { ChevronDown } from "@kutur-kit/effect-ui-stylex/icons";

export { hairline } from "../testing.ts";
export const tokens = () => import("../design/tokens.stylex.ts");
export const used = [Button, ChevronDown] satisfies ReadonlyArray<Tone>;
`,
    errors: Array.from({ length: 5 }, () => "effect-ui-stylex-layers/layer"),
    messages: [
      "src/mechanism/audit cannot import src/design/looks. The mechanism imports src/mechanism alone.",
      "src/mechanism/audit cannot import src/components/button.",
      "src/mechanism/audit cannot import src/design/icons.",
      "src/mechanism/audit cannot import src/testing.",
      "src/mechanism/audit cannot import src/design/tokens.stylex.",
    ],
  },
  {
    file: `${library}/src/mechanism/internal/dev-stylesheets.ts`,
    code: `import "../../design/looks.ts";
import { compiled } from "../compiled.ts";

export const used = compiled;
`,
    errors: ["effect-ui-stylex-layers/layer"],
    messages: ["src/mechanism/internal/dev-stylesheets cannot import src/design/looks."],
  },
  {
    // Loaders that are no import name a module as one does, and so does a path from the root of
    // the file system.
    file: `${library}/src/mechanism/compiled.ts`,
    code: `import { createRequire } from "node:module";
import { vi } from "vitest";
import absolute from "<root>/${library}/src/design/looks.ts";
import url from "file://<root>/${library}/src/design/icons.ts";

export const all = import.meta.glob("../design/*.ts");
export const some = import.meta.glob(["./internal/*.ts", "../components/button.ts"], { eager: true });
export const file = new URL("../design/looks.ts", import.meta.url);
export const sheet = new URL("./reset.css", import.meta.url);
export const required = createRequire(import.meta.url)("../design/looks.ts");
export const resolved = [import.meta.resolve("../design/looks.ts"), require.resolve("../design/looks.ts")];
export const actual = vi.importActual("../design/looks.ts");
// A URL from another base, and a call that names no module.
export const elsewhere = new URL("../design/looks.ts", "https://example.com/a/");
export const stubbed = vi.stubEnv("../design/looks.ts", "1");
export const used = [absolute, url];
`,
    errors: Array.from({ length: 9 }, () => "effect-ui-stylex-layers/layer"),
    messages: [
      "src/mechanism/compiled cannot import src/design/*.",
      "src/mechanism/compiled cannot import src/components/button.",
      "src/mechanism/compiled cannot import src/design/icons.",
    ],
  },
  {
    file: `${library}/src/design/looks.ts`,
    code: `import "../mechanism/compiled.ts";
import type { Style } from "../mechanism/style.ts";
import type { Lowest } from "@kutur-kit/effect-ui-stylex/style";
import { color } from "./tokens.stylex.ts";

export const used = [color] satisfies ReadonlyArray<Style | Lowest>;
`,
    errors: [],
  },
  {
    file: `${library}/src/design/icons.ts`,
    code: `import { buttonStyles } from "../components/button.ts";
import { effectUiStylex } from "../mechanism/vite.ts";
import { devStylesheets } from "../mechanism/internal/dev-stylesheets.ts";
import { hairline } from "../testing.ts";
import { grey } from "./palette/grey.ts";

export const used = [buttonStyles, effectUiStylex, devStylesheets, hairline, grey];
`,
    errors: [
      ...Array.from({ length: 4 }, () => "effect-ui-stylex-layers/layer"),
      "effect-ui-stylex-layers/noLayer",
    ],
    messages: [
      "src/design/icons cannot import src/components/button. The design imports src/design, and `style.ts` and `compiled.ts` of src/mechanism.",
      "src/design/icons cannot import src/mechanism/vite.",
      "src/design/icons cannot import src/mechanism/internal/dev-stylesheets.",
      "src/design/icons cannot import src/testing.",
      "./palette/grey.ts is in no layer.",
    ],
  },
  {
    file: `${library}/src/components/dialog.ts`,
    code: `import type { Style } from "../mechanism/style.ts";
import { Dialog } from "effect/ui/kit/Dialog";
import { ChevronDown } from "../design/icons.ts";
import { looks } from "../design/looks.ts";
import { color } from "../design/tokens.stylex.ts";
import { Button, type ButtonOptions } from "./button.ts";
import type { InputLook } from "./input.ts";
// Paths that leave the directory, or src, and come back name the same modules.
import { calendarMonths } from "../components/calendar.ts";
import { inputStyles } from "../../src/components/input.ts";
import { Separator as Rule } from "@kutur-kit/effect-ui-stylex/separator";

export const used = [Dialog, ChevronDown, looks, color, Button, calendarMonths, inputStyles, Rule] satisfies ReadonlyArray<Style | ButtonOptions | InputLook>;
`,
    errors: [],
  },
  {
    // A file of src/components that the package does not export, and a component that reaches it.
    file: `${library}/src/components/shared.ts`,
    code: `export const shared = "shared";
`,
    errors: ["effect-ui-stylex-layers/unexported"],
    messages: ["src/components/shared.ts is no module the package exports."],
  },
  {
    file: `${library}/src/components/tabs.ts`,
    code: `import { shared } from "./shared.ts";
import "./tabs.css";

export const every = import.meta.glob("./*.ts");
export const used = shared;
`,
    errors: Array.from({ length: 3 }, () => "effect-ui-stylex-layers/unexported"),
    messages: [
      "./shared.ts is no module the package exports.",
      "./tabs.css is no module the package exports.",
      "./*.ts is no module the package exports.",
    ],
  },
  {
    file: `${library}/src/components/toolbar.ts`,
    code: `import "./button.ts";
import * as Input from "./input.ts";
import Toggle from "./toggle.ts";
import { default as Select } from "./select.ts";
import Menu, { MenuItem } from "./menu.ts";

export { Button } from "./button.ts";
export * from "./separator.ts";
export type Options = import("./button.ts").ButtonOptions;
export const lazy = () => import("./dialog.ts");

import "../mechanism/compiled.ts";
import { audit } from "../mechanism/audit.ts";
import { grey } from "../design/palette.ts";
import { hairline } from "../testing.ts";
import { shared } from "./internal/shared.ts";
import { render } from "../../test/html.ts";
import { Button as Other } from "../../../second/src/components/button.ts";
import manifest from "../../package.json";
import { looks } from "../../dist/design/looks.js";
import { Dialog } from "/src/components/dialog.ts";

export const used = [Input, Toggle, Select, Menu, MenuItem, audit, grey, hairline, shared, render, Other, manifest, looks, Dialog];
`,
    errors: [
      ...Array.from({ length: 9 }, () => "effect-ui-stylex-layers/named"),
      ...Array.from({ length: 4 }, () => "effect-ui-stylex-layers/layer"),
      "effect-ui-stylex-layers/noLayer",
      ...Array.from({ length: 5 }, () => "effect-ui-stylex-layers/outside"),
    ],
    messages: [
      "Import the names you use of src/components/input,",
      "src/components/toolbar cannot import src/mechanism/compiled. A component imports `looks.ts`, `tokens.stylex.ts` and `icons.ts` of src/design, `style.ts` of src/mechanism and the named exports of the components beside it.",
      "src/components/toolbar cannot import src/mechanism/audit.",
      "src/components/toolbar cannot import src/design/palette.",
      "src/components/toolbar cannot import src/testing.",
      "./internal/shared.ts is in no layer.",
      "../../test/html.ts is not under this package's src.",
      "../../../second/src/components/button.ts is not under this package's src.",
      "../../package.json is not under this package's src.",
      "../../dist/design/looks.js is not under this package's src.",
      "/src/components/dialog.ts is not under this package's src.",
    ],
  },
  {
    file: `${library}/src/testing.ts`,
    code: `export * from "./mechanism/audit.ts";
`,
    errors: [],
  },
  {
    file: "packages/second/src/testing.ts",
    code: `import "./design/looks.ts";

export { Button } from "./components/button.ts";
export { audit } from "./mechanism/audit.ts";
`,
    errors: Array.from({ length: 2 }, () => "effect-ui-stylex-layers/layer"),
    messages: [
      "src/testing cannot import src/design/looks. src/testing.ts imports src/mechanism alone.",
      "src/testing cannot import src/components/button.",
    ],
  },
  {
    // A file in no layer is reported once, whatever it imports.
    file: `${library}/src/index.ts`,
    code: `export * from "./components/button.ts";
export * from "./mechanism/audit.ts";
`,
    errors: ["effect-ui-stylex-layers/noLayer"],
    messages: ["src/index.ts is in no layer."],
  },
  {
    file: `${library}/src/components/dialog/popup.ts`,
    code: `export const popup = "popup";
`,
    errors: ["effect-ui-stylex-layers/noLayer"],
    messages: ["src/components/dialog/popup.ts is in no layer."],
  },
  {
    // The library's tests reach its own files by path. Through the package's name, a file is as
    // closed to them as to an app.
    file: `${library}/test/button.test.ts`,
    code: `import { Button } from "../src/components/button.ts";
import { audit } from "../src/mechanism/audit.ts";
import { looks } from "@kutur-kit/effect-ui-stylex/src/design/looks.ts";

export const used = [Button, audit, looks];
`,
    errors: ["effect-ui-stylex-subpath/exported"],
  },
  {
    file: "apps/site/src/page.ts",
    code: `import { Button } from "../../../packages/effect-ui-stylex/src/components/button.ts";
import { looks } from "../node_modules/@kutur-kit/effect-ui-stylex/dist/design/looks.js";
import { audit } from "../../../packages/effect-ui-stylex/dist/mechanism/audit.js";
// A file outside the package's src and dist is not one of its modules.
import { render } from "../../../packages/effect-ui-stylex/test/html.ts";
import { Dialog } from "./components/dialog.ts";
import { Input } from "<root>/packages/effect-ui-stylex/src/components/input.ts";
import { devStylesheets } from "file://<root>/packages/effect-ui-stylex/src/mechanism/internal/dev-stylesheets.ts";

export const every = import.meta.glob("../../../packages/effect-ui-stylex/src/components/*.ts");
export const used = [Button, looks, audit, render, Dialog, Input, devStylesheets];
`,
    errors: [
      ...Array.from({ length: 3 }, () => "effect-ui-stylex-subpath/exported"),
      ...Array.from({ length: 3 }, () => "effect-ui-stylex-subpath/unexported"),
    ],
    messages: [
      "Import @kutur-kit/effect-ui-stylex/button. ../../../packages/effect-ui-stylex/src/components/button.ts names a file of the package",
      "Import @kutur-kit/effect-ui-stylex/looks.",
      "../../../packages/effect-ui-stylex/dist/mechanism/audit.js names a file that @kutur-kit/effect-ui-stylex does not export",
      "Import @kutur-kit/effect-ui-stylex/input.",
      "/packages/effect-ui-stylex/src/mechanism/internal/dev-stylesheets.ts names a file that @kutur-kit/effect-ui-stylex does not export",
      "../../../packages/effect-ui-stylex/src/components/*.ts names a file that @kutur-kit/effect-ui-stylex does not export",
    ],
  },
];

const preset = fileURLToPath(new URL("../src/effect-ui-stylex.ts", import.meta.url));

// The layers rule is on for `src` alone, as its path reading asks. The subpath rule is on for
// every file, as the preset has it.
const config = `import preset from ${JSON.stringify(preset)};

export default {
  jsPlugins: preset.jsPlugins,
  rules: { "kit/effect-ui-stylex-subpath": "error" },
  overrides: [{ files: ["packages/*/src/**"], rules: { "kit/effect-ui-stylex-layers": "error" } }],
};
`;

const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

const placeholder = /\\\{\\\{\w+\\\}\\\}/g;

type Diagnostic = Readonly<{ code: string; message: string; filename: string }>;

// `<rule>/<messageId>` for a kit diagnostic, with each `{{placeholder}}` matching any text.
const idOf = ({ code, message }: Diagnostic) => {
  const [, rule = ""] = /^kit\((.+)\)$/.exec(code) ?? [];

  const [messageId = message] =
    Object.entries(plugin.rules[rule]?.meta?.messages ?? {}).find(([, template]) =>
      new RegExp(`^${escape(template).replaceAll(placeholder, ".+")}$`).test(message),
    ) ?? [];

  return `${rule}/${messageId}`;
};

await test("the layers and subpath rules report each import across a boundary of the library", (context) => {
  // Oxlint names a file by its real path, which an absolute specifier in a case must share.
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "kit-layers-")));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  writeFileSync(join(directory, "oxlint.config.ts"), config);

  for (const { file, code } of cases) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), code.replaceAll("<root>", directory));
  }

  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "oxlint",
      "--config",
      join(directory, "oxlint.config.ts"),
      "--format",
      "json",
      directory,
    ],
    { encoding: "utf8" },
  );

  assert.equal(result.status, 1, result.stdout + result.stderr);

  // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

  // A rule that throws leaves its file without reports, which a case that expects none would pass.
  assert.deepEqual(
    diagnostics.filter(({ message }) => message.startsWith("Error running JS plugin")),
    [],
  );

  for (const { file, errors, messages = [] } of cases) {
    const found = diagnostics.filter(({ filename }) => filename === join(directory, file));

    const shown = JSON.stringify(
      found.map(({ code, message }) => `${code}: ${message}`),
      null,
      2,
    );

    assert.deepEqual(found.map(idOf).sort(), [...errors].sort(), `${file}: ${shown}`);

    for (const text of messages) {
      assert.ok(
        found.some(({ message }) => message.includes(text)),
        `${file} has no message with "${text}": ${shown}`,
      );
    }
  }
});

// Oxlint hands a rule the file's name as the platform writes it, which this machine cannot
// produce with `\`.
await test("the rules read a Windows file name and specifier as they read a POSIX one", () => {
  const dialog = String.raw`C:\kit\packages\effect-ui-stylex\src\components\dialog.ts`;

  assert.equal(crossing(dialog, "./button.ts", true), undefined);
  assert.equal(crossing(dialog, String.raw`..\design\looks.ts`, true), undefined);
  assert.equal(crossing(dialog, String.raw`..\mechanism\audit.ts`, true)?.messageId, "layer");
  assert.equal(crossing(dialog, String.raw`..\..\test\html.ts`, true)?.messageId, "outside");
  assert.equal(
    crossing(dialog, String.raw`C:\kit\packages\effect-ui-stylex\src\mechanism\audit.ts`, true)
      ?.messageId,
    "layer",
  );
  assert.equal(
    crossing(dialog, "file:///C:/kit/packages/effect-ui-stylex/src/testing.ts", true)?.messageId,
    "layer",
  );

  const page = String.raw`C:\kit\apps\site\src\page.ts`;
  const button = String.raw`..\..\..\packages\effect-ui-stylex\src\components\button.ts`;

  assert.equal(libraryFile(page, button), "components/button.ts");
  assert.equal(
    libraryFile(page, String.raw`C:\kit\packages\effect-ui-stylex\dist\design\looks.js`),
    "design/looks.js",
  );
  assert.equal(
    libraryFile(String.raw`C:\kit\packages\effect-ui-stylex\test\button.test.ts`, button),
    undefined,
  );
  assert.equal(
    libraryFile(page, String.raw`@kutur-kit\effect-ui-stylex\src\components\button.ts`),
    "components/button.ts",
  );
});
