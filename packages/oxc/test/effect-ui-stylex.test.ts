import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import plugin from "../src/plugin.ts";

type Case = Readonly<{
  file: string;
  code: string;
  // `<rule>/<messageId>` for kit rules, `stylex/<rule>` for StyleX's.
  errors: ReadonlyArray<string>;
  // Text the file's messages must contain, for messages that name the fix.
  messages?: ReadonlyArray<string>;
}>;

const preamble = `import type { Html } from "effect/ui/html";
import * as stylex from "@stylexjs/stylex";
`;

// Every name a case may use of the components. The cases read kit's and StyleX's diagnostics
// alone, so an import a case leaves unused fails none.
const library = `import { Button, buttonStyles } from "@kutur-kit/effect-ui-stylex/button";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogPopup,
  DialogTitle,
  DialogViewport,
  type DialogParts,
} from "@kutur-kit/effect-ui-stylex/dialog";
import { ContextMenu } from "@kutur-kit/effect-ui-stylex/menu";
import { Select } from "@kutur-kit/effect-ui-stylex/select";
import { ToastProvider } from "@kutur-kit/effect-ui-stylex/toast";
`;

const cases: ReadonlyArray<Case> = [
  {
    file: "class-look-bad.ts",
    code: `${preamble}${library}
const styles = stylex.create({ a: { color: "red" } });

export const chained = <M>(h: Html.H<M>) => Button(h).class("wide");
export const attribute = <M>(h: Html.H<M>) => Button(h).children("Save").attr("class", "wide");
export const second = <M>(h: Html.H<M>) => Button(h).attrs(stylex.attrs(styles.a));
export const spread = <M>(h: Html.H<M>) => Button(h).attrs({ id: "save", ...stylex.attrs(styles.a) });
// The look replaces the class of the element a drawn function is given.
export const given = <M>(h: Html.H<M>) => Button(h, { element: h.button.class("card") });
export const dialog = <M>(h: Html.H<M>) =>
  Dialog(h, {
    props: { open: false },
    onEmit: {},
    view: (dialog) =>
      h.div.children(
        // A part hands back the builder it took, so the class lands on the drawn button.
        dialog.trigger(Button(h)).class("wide"),
        DialogContent(h, dialog)?.class("wide"),
        DialogPopup(h, dialog).children(DialogTitle(h, dialog).attrs({ class: "big" })),
      ),
  });
`,
    errors: [...Array.from({ length: 7 }, () => "effect-ui-class/look"), "effect-ui-class/element"],
    messages: [
      "Pass these styles as the `style` option of Button, which applies them after its look in one stylex.attrs call.",
      "Pass these styles as the `style` option of DialogTitle",
      "It sets the class of the element it is given, so the class this element has is replaced.",
    ],
  },
  {
    file: "class-look-good.ts",
    code: `${preamble}${library}
const styles = stylex.create({ a: { color: "red" } });

export const styled = <M>(h: Html.H<M>) =>
  Button(h, { style: styles.a }).children("Save").attr("type", "submit");
// The element a drawn function is given keeps its other attributes.
export const given = <M>(h: Html.H<M>) =>
  Button(h, { element: h.button.key("save").attrs({ id: "save" }) });
// A child's class is another element's.
export const child = <M>(h: Html.H<M>) => Button(h).children(h.span.attrs(stylex.attrs(styles.a)));
// The look on an element of the app's own, with its own styles after it in the one call.
export const link = <M>(h: Html.H<M>) =>
  h.a.attrs({ href: "/docs", ...stylex.attrs(buttonStyles({ variant: "ghost" }), styles.a) });
// A function of the app's own does with a builder what it likes: \`frame\` is no parts object.
export const framed = <M>(h: Html.H<M>, frame: { around: (inner: unknown) => Html.Element<M> }) =>
  frame.around(h.div.attrs({ id: "inner" })).class("outer");
`,
    errors: [],
  },
  {
    file: "one-call-bad.ts",
    code: `${preamble}
const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" } });

export const twice = <M>(h: Html.H<M>) =>
  h.div.attrs(stylex.attrs(styles.a)).children("Inbox").attrs(stylex.attrs(styles.b));
export const mixed = <M>(h: Html.H<M>) =>
  h.div.class("card").attrs({ id: "inbox", ...stylex.attrs(styles.a) });
export const raw = <M>(h: Html.H<M>) => h.div.class("card").attr("class", "wide");
`,
    errors: Array.from({ length: 3 }, () => "effect-ui-class/oneCall"),
    messages: [
      "Pass every style of this element to one stylex.attrs(...) call, conditions included.",
    ],
  },
  {
    file: "one-call-good.ts",
    code: `${preamble}
const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" } });

// A child's class is another element's, whether the children are chained or passed in a call.
export const own = <M>(h: Html.H<M>, isWide: boolean) =>
  h.div.attrs(stylex.attrs(styles.a, isWide && styles.b)).children(h.span.class("label"));
export const called = <M>(h: Html.H<M>) => h.div(h.span.class("label")).class("card");
// Attributes without a class, then the class.
export const named = <M>(h: Html.H<M>) =>
  h.div.attrs({ id: "inbox" }).attr("role", "group").attrs(stylex.attrs(styles.a));
`,
    errors: [],
  },
  {
    file: "raw-part-bad.ts",
    code: `${preamble}import { Tooltip } from "effect/ui/kit/Tooltip";
${library}
const styles = stylex.create({ a: { color: "red" } });

export const dialog = <M>(h: Html.H<M>) =>
  Dialog(h, {
    props: { open: true },
    onEmit: {},
    view: (dialog) =>
      h.div.children(
        dialog.trigger(h.button).children("Open"),
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div),
          dialog.viewport(h.div).children(
            // Styles of the app's own do not make it the library's popup.
            dialog.popup(h.div.attrs(stylex.attrs(styles.a))).children(
              dialog.title(h.h2).children("Rename"),
              dialog.close(h.button.key("close")).children("Close"),
            ),
          ),
        ),
      ),
  });
export const select = <M>(h: Html.H<M>) =>
  Select(h, {
    props: { open: false, value: "a", items: [] },
    onEmit: {},
    view: (select) =>
      h.div.children(
        select.trigger(h.button),
        select.item({ element: h.div, value: "a" }),
        // Another component's part around the element leaves it bare.
        Tooltip(h, { props: {}, view: (tooltip) => select.label(tooltip.trigger(h.div)) }),
      ),
  });
// A component whose parts are drawn by functions named after another.
export const toasts = <M>(h: Html.H<M>) =>
  ToastProvider(h, { props: {}, onEmit: {}, view: (stack) => stack.viewport(h.div) });
`,
    errors: [
      ...Array.from({ length: 9 }, () => "effect-ui-raw-part/drawn"),
      "effect-ui-raw-part/button",
    ],
    messages: [
      "Draw this part with DialogPopup(h, dialog) from @kutur-kit/effect-ui-stylex/dialog, and chain its children on the result.",
      "Draw this part with SelectItem(h, select) from @kutur-kit/effect-ui-stylex/select",
      "Draw this part with ToastViewport(h, stack) from @kutur-kit/effect-ui-stylex/toast",
      "Give dialog.trigger(...) a drawn button, as dialog.trigger(Button(h)).",
    ],
  },
  {
    file: "raw-part-good.ts",
    code: `${preamble}import { Dialog as UiDialog } from "effect/ui/kit/Dialog";
${library}
const styles = stylex.create({ a: { color: "red" } });

export const dialog = <M>(h: Html.H<M>, mine: Html.Element<M>) =>
  Dialog(h, {
    props: { open: true },
    onEmit: {},
    view: (dialog) =>
      h.div.children(
        dialog.trigger(Button(h, { active: dialog.open })).children("Open"),
        dialog.close(Button(h).attr("aria-label", "Close")),
        // The portal has no look: it is the <div> in the top layer the layers are drawn in.
        dialog.portal(h.div)?.children(
          DialogBackdrop(h, dialog),
          DialogViewport(h, dialog).children(
            DialogPopup(h, dialog, { style: styles.a }).children(DialogTitle(h, dialog)),
          ),
        ),
        // An element made elsewhere is the app's to know.
        dialog.description(mine),
      ),
  });
// effect/ui/kit's own component, in an app that draws every element itself.
export const own = <M>(h: Html.H<M>) =>
  UiDialog(h, {
    props: { open: true },
    onEmit: {},
    view: (dialog) => dialog.popup(h.div.attrs(stylex.attrs(styles.a))),
  });
// A helper that takes the parts as a parameter is not followed.
export const helper = <M>(h: Html.H<M>, dialog: DialogParts) => dialog.popup(h.div);
// A context menu opens over its trigger, which is an area of the page and no button.
export const area = <M>(h: Html.H<M>) =>
  ContextMenu(h, { props: { open: false }, onEmit: {}, view: (menu) => menu.trigger(h.div) });
`,
    errors: [],
  },
  {
    file: "state-key-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  // No attribute of effect/ui/kit's.
  card: { color: { default: "black", ":is([data-theme=dark])": "white" } },
  // A condition under the key.
  popup: {
    opacity: { default: 1, ":is([data-starting-style])": { default: 0, "@media (prefers-reduced-motion: reduce)": 1 } },
  },
  // Two keys that one element can match.
  item: { backgroundColor: { default: "transparent", ":is([data-highlighted])": "gray", ":is([data-selected])": "blue" } },
  side: { translate: { default: "none", ':is([data-side="top"])': "0 4px", ":is([data-instant])": "0 0" } },
});
`,
    // valid-styles rejects the conditions under a key too, without saying where they go.
    errors: [
      "effect-ui-state-key/unknown",
      "effect-ui-state-key/nested",
      "stylex/valid-styles",
      "effect-ui-state-key/overlap",
      "effect-ui-state-key/overlap",
    ],
    messages: [
      "effect/ui/kit writes no data-theme, so ':is([data-theme=dark])' matches none of its parts.",
      "Give ':is([data-starting-style])' a plain value.",
      "Exclude one from the other, as ':is([data-selected]):not([data-highlighted])'.",
    ],
  },
  {
    file: "state-key-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  positioner: { visibility: { default: null, ":is([data-anchor-hidden])": "hidden" } },
  // One key excludes the other, or both need one attribute at different values.
  item: {
    backgroundColor: { default: "transparent", ":is([data-highlighted]):not([data-selected])": "gray", ":is([data-selected])": "blue" },
  },
  side: { translate: { default: "none", ':is([data-side="top"])': "0 4px", ':is([data-side="bottom"])': "0 -4px" } },
  // The browser's own states and ARIA attributes are not this rule's.
  field: {
    borderColor: { default: "gray", ":user-invalid": "red" },
    backgroundColor: { default: "white", ':is([aria-selected="true"])': "lightblue" },
  },
});
`,
    errors: [],
  },
  {
    file: "bare-attribute-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  card: { color: { default: "black", "[data-theme=dark]": "white" } },
});
`,
    errors: ["effect-ui-stylex-condition-key/bareAttribute"],
    messages: ["Write ':is([data-theme=dark])' instead of '[data-theme=dark]'."],
  },
  {
    file: "bare-attribute-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  card: { color: { default: "black", ":is([data-open])": "white" } },
});
`,
    errors: [],
  },
  {
    file: "media-order-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  wide: { padding: { default: 8, "@media (min-width: 640px)": 16, "@media (min-width: 320px)": 12 } },
  narrow: { padding: { default: 8, "@media (max-width: 40rem)": 4, "@media (max-width: 1024px)": 6 } },
  range: { padding: { default: 8, "@media (width >= 768px)": 16, "@media (min-width: 48rem)": 12 } },
  motion: {
    padding: { default: 8, "@media (min-width: 640px) and (prefers-reduced-motion: reduce)": 4, "@media (min-width: 320px)": 6 },
  },
  dark: {
    color: { default: "black", "@media (prefers-color-scheme: dark) and (min-width: 640px)": "white", "@media (prefers-color-scheme:dark)": "gray" },
  },
});
`,
    errors: Array.from({ length: 5 }, () => "effect-ui-stylex-condition-key/mediaOrder"),
    messages: [
      "'@media (min-width: 640px)' never matches: StyleX rewrites each media query to exclude the ones after it in the same property, and '@media (min-width: 320px)' matches wherever it does.",
    ],
  },
  {
    file: "media-order-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  wide: { padding: { default: 8, "@media (min-width: 320px)": 12, "@media (min-width: 640px)": 16 } },
  narrow: { padding: { default: 8, "@media (max-width: 1024px)": 6, "@media (max-width: 40rem)": 4 } },
  // The later query stops just below 768px, so the earlier one still matches at 768px.
  edge: { padding: { default: 8, "@media (max-width: 768px)": 6, "@media (width < 768px)": 4 } },
  // The later query is narrower, so the earlier one still matches below 640px.
  motion: { transitionDuration: { default: "200ms", "@media (prefers-reduced-motion: reduce)": "0s", "@media (min-width: 640px)": "300ms" } },
  // The later query needs a feature the earlier one does not, so the earlier one still matches
  // without it.
  reduced: {
    padding: { default: 8, "@media (min-width: 640px)": 6, "@media (min-width: 320px) and (prefers-reduced-motion: reduce)": 4 },
  },
  compound: {
    padding: { default: 8, "@media (min-width: 320px)": 6, "@media (min-width: 640px) and (prefers-reduced-motion: reduce)": 4 },
  },
});
`,
    errors: [],
  },
  {
    file: "focus-rank-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: { backgroundColor: { default: "white", ":hover": { default: null, "@media (hover: hover)": "gray" }, ":focus-visible": "blue" } },
  field: { borderColor: { default: "gray", ":focus-within": "blue", ":hover": { default: null, "@media (hover: hover)": "black" } } },
  link: { color: { default: "black", ":focus": "red", ":focus-visible": "blue" } },
  input: { borderColor: { default: "gray", ":user-invalid": "red", ":focus-visible": "blue" } },
  drop: { outlineColor: { default: "transparent", ":hover": { default: null, "@media (hover: hover)": "gray" }, ":has(:focus-visible)": "blue" } },
});
`,
    errors: Array.from({ length: 5 }, () => "effect-ui-stylex-condition-key/focusRank"),
    messages: [
      "StyleX 0.19 ranks ':focus-visible' below ':hover', so ':hover' wins wherever both match and hides the focus style.",
      "StyleX 0.19 ranks ':focus-visible' below ':user-invalid'",
      "StyleX 0.19 ranks ':has(:focus-visible)' below ':hover'",
    ],
  },
  {
    file: "focus-rank-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: {
    backgroundColor: { default: "white", "@media (hover: hover)": { default: "white", ":hover:not(:focus-visible)": "gray" }, ":focus-visible": "blue" },
    outlineWidth: { default: 0, ":focus-visible": 2 },
    opacity: { default: 1, ":hover": { default: null, "@media (hover: hover)": 0.8 }, ":active": 0.6 },
  },
  field: { borderColor: { default: "gray", ":focus": "blue", ":focus-within": "black" } },
  // Ties: StyleX ranks both keys of each pair alike, 40 or 45, and orders them by value, which the
  // rule leaves alone.
  card: { outlineColor: { default: "transparent", ":is([data-highlighted])": "white", ":focus-visible": "blue" } },
  drop: { outlineColor: { default: "transparent", ":has(:user-invalid)": "red", ":has(:focus-visible)": "blue" } },
});
`,
    errors: [],
  },
  {
    file: "hover-gate-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: { backgroundColor: { default: "white", ":hover": "gray" } },
  chain: { opacity: { default: 1, ":hover:not(:focus-visible)": 0.8 } },
  // The default branch applies where the query does not match.
  partial: { color: { default: "black", ":hover": { default: "gray", "@media (hover: hover)": "navy" } } },
  // Any pointer that hovers is not the primary one: a phone with a stylus matches.
  anyHover: { color: { default: "black", ":hover": { default: null, "@media (any-hover: hover)": "gray" } } },
  focused: { color: { default: "black", ":focus-visible": { default: "blue", ":hover": "navy" } } },
  wide: { color: { default: "black", "@media (min-width: 640px)": { default: "black", ":hover": "gray" } } },
  field: { "::placeholder": { color: { default: "gray", ":hover": "black" } } },
  row: { color: { default: "black", [stylex.when.ancestor(":hover")]: "blue" } },
  tinted: (tint: string) => ({ color: { default: "black", ":hover": tint } }),
});
`,
    errors: Array.from({ length: 9 }, () => "effect-ui-stylex-hover-gate/gate"),
    messages: [
      "Put this hover style under @media (hover: hover): touch browsers keep :hover after a tap, so the style sticks.",
    ],
  },
  {
    file: "hover-gate-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: { backgroundColor: { default: "white", ":hover": { default: null, "@media (hover: hover)": "gray" } } },
  wide: { opacity: { default: 1, ":hover": { default: null, "@media (hover:hover) and (min-width: 640px)": 0.8 } } },
  // StyleX's valid-styles takes no conditions under a chained or stylex.when key, so their gate
  // goes around them.
  chain: { opacity: { default: 1, "@media (hover: hover)": { default: 1, ":hover:not(:focus-visible)": 0.8 } } },
  row: { color: { default: "black", "@media (hover: hover)": { default: "black", [stylex.when.ancestor(":hover")]: "blue" } } },
  field: { "::placeholder": { color: { default: "gray", ":hover": { default: null, "@media (hover: hover)": "black" } } } },
  tinted: (tint: string) => ({ color: { default: "black", ":hover": { default: null, "@media (hover: hover)": tint } } }),
  focused: { outlineWidth: { default: 0, ":focus-visible": 2 } },
});
`,
    errors: [],
  },
  {
    file: "tokens.stylex.ts",
    code: `import * as stylex from "@stylexjs/stylex";

export const color = stylex.defineVars({ surface: "#ffffff" });
`,
    errors: [],
  },
  {
    file: "theme-good.ts",
    code: `import * as stylex from "@stylexjs/stylex";

import { color } from "./tokens.stylex.ts";

// A theme is StyleX's own: for the page or for one region.
export const dark = stylex.createTheme(color, { surface: "#000000" });
`,
    errors: [],
  },
  {
    file: "valid-styles-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { colour: "red" } });
`,
    errors: ["stylex/valid-styles"],
  },
  {
    file: "no-unused-bad.ts",
    code: `${preamble}
const styles = stylex.create({ used: { color: "red" }, unused: { color: "blue" } });

export const used = styles.used;
`,
    errors: ["stylex/no-unused"],
  },
  {
    file: "valid-shorthands-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { margin: "1px 2px" } });
`,
    errors: ["stylex/valid-shorthands"],
  },
  {
    file: "internal-import-bad.ts",
    code: `import { patch } from "effect/ui/internal/vdom";
import type { Listener } from "effect/ui/html/internal/events";
import focus = require("effect/ui/kit/internal/focus");

export * from "effect/ui/kit/internal/floating/position";
export { trap } from "effect/ui/kit/internal/focus";
export type Rect = import("effect/ui/kit/internal/floating/position").Rect;
export const lazy = () => import("effect/ui/internal/vdom");
export const template = () => import(\`effect/ui/internal/vdom\`);
export const required = require("effect/ui/internal");
// An internal directory at any depth.
export { parse } from "effect/ui/html/markdown/internal/parse";
// A file of the package, through its name or by a path into node_modules, on either platform.
export { Dialog } from "effect/dist/ui/kit/Dialog.js";
export { View } from "../node_modules/effect/src/ui/View.ts";
export { Html } from "..\\\\node_modules\\\\effect\\\\dist\\\\ui\\\\html\\\\Html.js";
// Loaders that are no import.
export const actual = vi.importActual("effect/ui/kit/internal/focus");
export const resolved = import.meta.resolve("effect/ui/internal/vdom");
export const every = import.meta.glob("/node_modules/effect/dist/ui/kit/internal/*.js");
export const used = [patch, focus] satisfies ReadonlyArray<Listener>;
`,
    errors: [
      ...Array.from({ length: 12 }, () => "effect-ui-internal-import/internal"),
      ...Array.from({ length: 4 }, () => "effect-ui-internal-import/file"),
    ],
    messages: [
      "effect exports nothing under an `internal` directory, so effect/ui/kit/internal/focus is no part of its API",
      "effect/dist/ui/kit/Dialog.js names a file of the package",
    ],
  },
  {
    file: "internal-import-good.ts",
    code: `import { Component } from "effect/ui";
import { Html } from "effect/ui/html/Html";
import { Dialog } from "effect/ui/kit/Dialog";
// Modules that only look like effect/ui's: another package, an app's own directory, a name that
// starts with the word.
import { a } from "@scope/effect/ui/internal/a";
import { b } from "./effect/ui/internal/b";
import { c } from "effect/ui/kit/internals";
import { d } from "side-effect/dist/ui/d";

// A specifier computed at run time names no module the rule can read.
export const lazy = (name: string) => import(name);
export const used = [Component, Html, Dialog, a, b, c, d];
`,
    errors: [],
  },
  {
    file: "subpath-bad.ts",
    code: `import { Button } from "@kutur-kit/effect-ui-stylex/src/components/button.ts";
import type { Style } from "@kutur-kit/effect-ui-stylex/dist/mechanism/style.d.ts";
import "@kutur-kit/effect-ui-stylex/dist/mechanism/reset.css";

export * from "@kutur-kit/effect-ui-stylex/dist/design/tokens.stylex.js";
export { hairline } from "@kutur-kit/effect-ui-stylex/src/testing.ts";
export const dialog = () => import("./node_modules/@kutur-kit/effect-ui-stylex/dist/components/dialog.js");
// Files the package does not export: the audit behind /testing, an internal module, and a file
// that has an exported module's name in another directory.
export { audit } from "@kutur-kit/effect-ui-stylex/src/mechanism/audit.ts";
export { devStylesheets } from "@kutur-kit/effect-ui-stylex/dist/mechanism/internal/dev-stylesheets.js";
export { looks } from "@kutur-kit/effect-ui-stylex/src/components/looks.ts";
export const used = (style: Style) => Button(style);
`,
    errors: [
      ...Array.from({ length: 6 }, () => "effect-ui-stylex-subpath/exported"),
      ...Array.from({ length: 3 }, () => "effect-ui-stylex-subpath/unexported"),
    ],
    messages: [
      "Import @kutur-kit/effect-ui-stylex/button. @kutur-kit/effect-ui-stylex/src/components/button.ts names a file of the package",
      "Import @kutur-kit/effect-ui-stylex/style.",
      "Import @kutur-kit/effect-ui-stylex/reset.css.",
      "Import @kutur-kit/effect-ui-stylex/tokens.stylex.",
      "Import @kutur-kit/effect-ui-stylex/testing.",
      "Import @kutur-kit/effect-ui-stylex/dialog.",
      "@kutur-kit/effect-ui-stylex/src/mechanism/audit.ts names a file that @kutur-kit/effect-ui-stylex does not export",
    ],
  },
  {
    file: "subpath-good.ts",
    code: `import "@kutur-kit/effect-ui-stylex/reset.css";
import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { color } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
// Another package, and an app's own src.
import { extra } from "@kutur-kit/effect-ui-stylex-extras/src/extra.ts";
import { page } from "./src/components/button.ts";

export const used = [Button, color, extra, page];
`,
    errors: [],
  },
  {
    file: "enforce-extension-bad.ts",
    code: `import * as stylex from "@stylexjs/stylex";

export const color = stylex.defineVars({ surface: "#ffffff" });
`,
    errors: ["stylex/enforce-extension"],
  },
  {
    file: "no-legacy-contextual-styles-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { ":active": { color: "red" } } });
`,
    // valid-styles rejects the same key, as a condition outside a property.
    errors: ["stylex/no-legacy-contextual-styles", "stylex/valid-styles"],
  },
  {
    file: "no-nonstandard-styles-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { float: "start" } });
`,
    // valid-styles rejects the same value.
    errors: ["stylex/no-nonstandard-styles", "stylex/valid-styles"],
  },
];

const source = fileURLToPath(new URL("../src/effect-ui-stylex.ts", import.meta.url));

const json = fileURLToPath(new URL("../dist/effect-ui-stylex.json", import.meta.url));

// The two ways an app loads the preset: the TS module, and the JSON form a build generates.
const forms = [
  {
    config: "oxlint.config.ts",
    contents: `import preset from ${JSON.stringify(source)};\nexport default preset;\n`,
  },
  { config: ".oxlintrc.json", contents: JSON.stringify({ extends: [json] }) },
];

const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

const placeholder = /\\\{\\\{\w+\\\}\\\}/g;

// Which of the rule's messages a diagnostic shows, with each `{{placeholder}}` matching any text.
const messageIdOf = (rule: string, message: string) =>
  Object.entries(plugin.rules[rule]?.meta?.messages ?? {}).find(([, template]) =>
    new RegExp(`^${escape(template).replaceAll(placeholder, ".+")}$`).test(message),
  )?.[0];

type Diagnostic = Readonly<{ code: string; message: string; filename: string }>;

const idOf = ({ code, message }: Diagnostic) => {
  const [, prefix, rule = ""] = /^(kit|stylex)\((.+)\)$/.exec(code) ?? [];

  if (prefix === "stylex") return `stylex/${rule}`;

  return prefix === "kit" ? `${rule}/${messageIdOf(rule, message) ?? message}` : undefined;
};

for (const { config, contents } of forms) {
  await test(`${config} reports each effect-ui-stylex mistake and accepts its fix`, (context) => {
    assert.ok(existsSync(json), "dist/effect-ui-stylex.json is missing. Run `pnpm build` first.");

    const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-stylex-"));
    context.after(() => rmSync(directory, { recursive: true, force: true }));

    writeFileSync(join(directory, config), contents);

    for (const { file, code } of cases) writeFileSync(join(directory, file), code);

    const result = spawnSync(
      "pnpm",
      ["exec", "oxlint", "--config", join(directory, config), "--format", "json", directory],
      { encoding: "utf8" },
    );

    const output = result.stdout + result.stderr;

    assert.equal(result.status, 1, output);

    // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
    const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

    // A rule that throws leaves its file without the rule's reports, which a case that expects
    // none would pass.
    assert.deepEqual(
      diagnostics.filter(({ message }) => message.startsWith("Error running JS plugin")),
      [],
    );

    for (const { file, errors, messages = [] } of cases) {
      const found = diagnostics.filter(({ filename }) => filename === join(directory, file));
      const ids = found.flatMap((diagnostic) => idOf(diagnostic) ?? []);

      const shown = JSON.stringify(
        found.map(({ code, message }) => `${code}: ${message}`),
        null,
        2,
      );

      assert.deepEqual(ids.sort(), [...errors].sort(), `${file}: ${shown}`);

      for (const text of messages) {
        assert.ok(
          found.some(({ message }) => message.includes(text)),
          `${file} has no message with "${text}": ${shown}`,
        );
      }
    }
  });
}

await test("a bare attribute key's suggestion wraps it in :is()", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-stylex-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const file = join(directory, "styles.ts");

  writeFileSync(config, forms[0]?.contents ?? "");
  writeFileSync(
    file,
    `import * as stylex from "@stylexjs/stylex";\n\nexport const styles = stylex.create({ card: { color: { default: "black", '[data-theme="dark"]': "white" } } });\n`,
  );

  const lint = (...flags: ReadonlyArray<string>) =>
    spawnSync("pnpm", ["exec", "oxlint", "--config", config, ...flags, file], { encoding: "utf8" });

  lint("--fix");
  assert.match(readFileSync(file, "utf8"), /'\[data-theme="dark"\]'/);

  lint("--fix-suggestions");
  assert.match(readFileSync(file, "utf8"), /":is\(\[data-theme=\\"dark\\"\]\)"/);
});

// The rule for a library of drawn elements, which the preset leaves off: an app's own styles
// reach no `style` option.
await test("effect-ui-look-level reports a look narrower than a style option can replace", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-stylex-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const file = join(directory, "looks.ts");

  writeFileSync(
    config,
    `import preset from ${JSON.stringify(source)};\nexport default { jsPlugins: preset.jsPlugins, rules: { "kit/effect-ui-look-level": "error" } };\n`,
  );
  writeFileSync(
    file,
    `import * as stylex from "@stylexjs/stylex";

export const looks = stylex.create({
  header: { display: "grid", paddingInlineEnd: 32 },
  popup: { overflowY: "auto", overscrollBehavior: "contain", marginTop: 4 },
  corner: { position: "absolute", insetBlockStart: 16, right: 16 },
  edge: { borderBlockEndWidth: 1, borderEndStartRadius: 0 },
  moved: (x: number) => ({ left: x }),
  // A whole level, which a caller's style replaces.
  box: { paddingInline: 16, paddingBlock: 8, marginBlock: 0, insetInline: 0, borderWidth: 1, borderRadius: 8, overflow: "hidden", rowGap: 4 },
});
`,
  );

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "json", file],
    { encoding: "utf8" },
  );

  // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

  const levels = diagnostics.flatMap(({ code, message }) => {
    const [, property, above] =
      /StyleX applies (\w+) over a caller's (\w+) whatever the order/.exec(message) ?? [];

    return code === "kit(effect-ui-look-level)" ? [`${property} < ${above}`] : [];
  });

  assert.deepEqual(levels.sort(), [
    "borderBlockEndWidth < borderWidth",
    "borderEndStartRadius < borderRadius",
    "insetBlockStart < insetBlock",
    "left < insetInline",
    "marginTop < marginBlock",
    "overflowY < overflow",
    "paddingInlineEnd < paddingInline",
    "right < insetInline",
  ]);
});
