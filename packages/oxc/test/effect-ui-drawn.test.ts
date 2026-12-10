// The rules of the /effect-ui preset that read an app's views and style modules: a part of a
// drawn component on a bare element, and a hover condition that holds on a device with no pointer
// to hover with.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

type Case = Readonly<{
  file: string;
  code: string;
  // `<rule>:<line>` for each report.
  errors: ReadonlyArray<string>;
  // Text the file's messages must contain, for messages that name the fix.
  messages?: ReadonlyArray<string>;
}>;

// Every name a case may use of the components. The cases read kit's diagnostics alone, so an
// import a case leaves unused fails none.
const library = `import type { Html } from "effect/ui/html";
import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogPopup,
  DialogTitle,
  DialogViewport,
  type DialogParts,
} from "@kutur-kit/effect-ui/dialog";
import { ContextMenu } from "@kutur-kit/effect-ui/menu";
import { Select } from "@kutur-kit/effect-ui/select";
import { Tabs, TabsElements } from "@kutur-kit/effect-ui/tabs";
import { ToastProvider } from "@kutur-kit/effect-ui/toast";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { card } from "./page.css.ts";
`;

const conds = `import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
`;

const cases: ReadonlyArray<Case> = [
  {
    file: "raw-part-bad.ts",
    code: `${library}import { Tooltip } from "effect/ui/kit/Tooltip";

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
            dialog.popup(h.div.attr("title", "Rename")).children(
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
// A component whose elements one function draws.
export const tabs = <M>(h: Html.H<M>) =>
  Tabs(h, {
    props: { value: "a", tabs: [] },
    onEmit: {},
    view: (tabs) => tabs.list(h.div).children(tabs.tab({ element: h.button, value: "a" })),
  });
`,
    errors: [
      "effect-ui-raw-part:25",
      "effect-ui-raw-part:27",
      "effect-ui-raw-part:28",
      "effect-ui-raw-part:29",
      "effect-ui-raw-part:30",
      "effect-ui-raw-part:31",
      "effect-ui-raw-part:43",
      "effect-ui-raw-part:44",
      "effect-ui-raw-part:46",
      "effect-ui-raw-part:51",
      "effect-ui-raw-part:57",
      "effect-ui-raw-part:57",
    ],
    messages: [
      "Draw this part with DialogPopup(h, dialog) from @kutur-kit/effect-ui/dialog, and chain its children on the result.",
      "Draw this part with SelectItem(h, select) from @kutur-kit/effect-ui/select",
      "Draw this part with ToastViewport(h, stack) from @kutur-kit/effect-ui/toast",
      "Draw this part with TabsElements(h, tabs).tab(…) from @kutur-kit/effect-ui/tabs",
      "Give dialog.trigger(...) a drawn button, as dialog.trigger(Button(h)).",
    ],
  },
  {
    file: "raw-part-good.ts",
    code: `${library}import { Dialog as UiDialog } from "effect/ui/kit/Dialog";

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
            DialogPopup(h, dialog).children(DialogTitle(h, dialog)),
          ),
        ),
        // An element made elsewhere is the app's to know.
        dialog.description(mine),
      ),
  });
// effect/ui/kit's own component, in an app that draws every element itself: the part is given
// where the element is drawn.
export const own = <M>(h: Html.H<M>) =>
  UiDialog(h, {
    props: { open: true },
    onEmit: {},
    view: (dialog) => Style.on(h, "div", card, { part: dialog.popup }),
  });
// A helper that takes the parts as a parameter is not followed.
export const helper = <M>(h: Html.H<M>, dialog: DialogParts) => dialog.popup(h.div);
// A context menu opens over its trigger, which is an area of the page and no button.
export const area = <M>(h: Html.H<M>) =>
  ContextMenu(h, { props: { open: false }, onEmit: {}, view: (menu) => menu.trigger(h.div) });
export const tabs = <M>(h: Html.H<M>) =>
  Tabs(h, {
    props: { value: "a", tabs: [] },
    onEmit: {},
    view: (tabs) => {
      const ui = TabsElements(h, tabs);

      return ui.list().children(ui.tab({ value: "a" }));
    },
  });
`,
    errors: [],
  },
  {
    file: "hover-gate-bad.css.ts",
    code: `${conds}import { hover as bare, hoverable } from "@kutur-kit/strict-css/Cond";

const row = Cond.mark("row");

export const raw = Look.make({ opacity: { rest: 0.5, [Cond.hover]: 1 } });
export const around = Look.make({ opacity: { rest: 0.5, [Cond.and(Cond.active, Cond.hover)]: 1 } });
export const joined = Look.make({ opacity: { rest: 0.5, [Cond.and(Cond.hover, Cond.active)]: 1 } });
export const negated = Look.make({ opacity: { rest: 0.5, [Cond.not(Cond.hover)]: 1 } });
export const named = Look.make({ opacity: { rest: 0.5, [bare]: 1 } });
// The gate of another branch holds nothing here.
export const beside = Look.make({ opacity: { rest: 0.5, [hoverable]: 0.75, [Cond.hover]: 1 } });
export const kept = Cond.hover;
`,
    errors: [
      "effect-ui-hover-gate:7",
      "effect-ui-hover-gate:8",
      "effect-ui-hover-gate:9",
      "effect-ui-hover-gate:10",
      "effect-ui-hover-gate:11",
      "effect-ui-hover-gate:13",
      "effect-ui-hover-gate:14",
    ],
    messages: ["Join this with Cond.hoverable, as Cond.and(Cond.hover, Cond.hoverable)"],
  },
  {
    // A mark's condition is one literal: the sentence joins `Cond.hoverable` around the call.
    file: "hover-gate-mark.css.ts",
    code: `${conds}
const row = Cond.mark("row");

export const within = Look.make({ opacity: { rest: 0.5, [Cond.within(row, Cond.hover)]: 1 } });
export const beside = Look.make({ opacity: { rest: 0.5, [Cond.beside(row, Cond.hover)]: 1 } });
`,
    errors: ["effect-ui-hover-gate:6", "effect-ui-hover-gate:7"],
    messages: [
      "Join the whole condition with Cond.hoverable, as Cond.and(Cond.within(mark, Cond.hover), Cond.hoverable)",
      "Join the whole condition with Cond.hoverable, as Cond.and(Cond.beside(mark, Cond.hover), Cond.hoverable)",
    ],
  },
  {
    file: "hover-gate-good.css.ts",
    code: `${conds}import { hover as gated } from "@kutur-kit/effect-ui/conds";

const row = Cond.mark("row");

const hover = Cond.and(Cond.hover, Cond.hoverable);

export const joined = Look.make({ opacity: { rest: 0.5, [hover]: 1 } });
export const library = Look.make({ opacity: { rest: 0.5, [gated]: 1 } });
export const around = Look.make({
  opacity: { rest: 0.5, [Cond.and(Cond.within(row, Cond.hover), Cond.hoverable)]: 1 },
});
export const nested = Look.make({
  opacity: { rest: 0.5, [Cond.hoverable]: { rest: 0.75, [Cond.hover]: 1 } },
});
// Another module's \`hover\` is not Cond's.
export const other = { hover: 1 }.hover;
`,
    errors: [],
  },
];

// A class set twice in one element's chain: each case is one element.
const classCases: ReadonlyArray<Case> = [
  {
    file: "class-bad.ts",
    code: `import type { Html } from "effect/ui/html";

export const twice = <M>(h: Html.H<M>, active: boolean) => [
  h.div.class("row").class(active && "active"),
  h.div.class("row").attr("id", "a").attr("class", "other"),
  h.div.attrs({ class: "row", id: "b" }).children("x").class("wide"),
  h.div.prop("className", "row").class("wide"),
  h.div.class("a").class("b").class("c"),
];
`,
    errors: [
      "effect-ui-class:4",
      "effect-ui-class:5",
      "effect-ui-class:6",
      "effect-ui-class:7",
      "effect-ui-class:8",
      "effect-ui-class:8",
    ],
    messages: ["Set this element's class once, as .class(a, b)."],
  },
  {
    file: "class-good.ts",
    code: `import type { Html } from "effect/ui/html";

export const once = <M>(h: Html.H<M>, active: boolean) => [
  h.div.class("row", active && "active").attr("id", "a"),
  // Two elements, a class each.
  h.div.class("row").children(h.span.class("cell")),
  h.div.attr("id", "b").attrs({ title: "t" }),
];
// Another object's method of that name is called once in a chain too.
export const other = { class: (name: string) => ({ id: (id: string) => name + id }) }
  .class("a")
  .id("b");
`,
    errors: [],
  },
];

const source = fileURLToPath(new URL("../src/effect-ui.ts", import.meta.url));

type Diagnostic = Readonly<{
  code: string;
  message: string;
  filename: string;
  labels: ReadonlyArray<Readonly<{ span: Readonly<{ line: number }> }>>;
}>;

await test("the effect-ui preset reports a bare part and a hover on every device, by line", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-drawn-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");

  writeFileSync(config, `import preset from ${JSON.stringify(source)};\nexport default preset;\n`);

  for (const { file, code } of [...cases, ...classCases]) {
    writeFileSync(join(directory, file), code);
  }

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "json", directory],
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

  for (const { file, errors, messages = [] } of [...cases, ...classCases]) {
    const reported = diagnostics.filter(
      ({ filename, code }) => filename === join(directory, file) && code.startsWith("kit("),
    );

    const found = reported
      .map(
        ({ code, labels }) => `${/^kit\((.+)\)$/.exec(code)?.[1] ?? code}:${labels[0]?.span.line}`,
      )
      .sort();

    assert.deepEqual(found, [...errors].sort(), `${file}: ${output}`);

    for (const text of messages) {
      assert.ok(
        reported.some(({ message }) => message.includes(text)),
        `${file} has no message with "${text}": ${reported.map(({ message }) => message).join("\n")}`,
      );
    }
  }
});
