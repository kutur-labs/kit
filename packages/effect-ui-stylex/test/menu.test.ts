// Menu and Menubar on the server, with no browser: the list `MenuContent` draws, its items in
// the list looks a Select's share, and the bar.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, surface, tones } from "../src/design/looks.ts";
import { Document } from "./app/document.ts";
import { EditorBar } from "./app/editor-bar.ts";
import { elements, has, tokens, withAttribute, withText, type Rendered } from "./html.ts";

const page = (open: "actions" | "commands" | null, query?: string) =>
  Effect.map(HtmlServer.renderToHtml(Document, { open, query }), ({ html }) => elements(html));

const item = (all: ReadonlyArray<Rendered>, label: string) => {
  const found = withText(all, label);

  return found.attributes.has("role") ? found : (found.ancestors[0] ?? found);
};

describe("Menu", () => {
  it.effect("draws the raised list in its positioner, each element in a look", () =>
    Effect.gen(function* () {
      const all = yield* page("actions");
      const menu = withAttribute(all, "role", "menu");
      const positioner = menu.ancestors[0];

      expect(menu.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(surface.raised))]),
      );
      expect(positioner?.attributes.get("popover")).toBe("manual");

      for (const element of [
        positioner,
        withText(all, "Document"),
        item(all, "Rename"),
        withText(all, "F2"),
        withAttribute(all, "role", "separator"),
        withAttribute(all, "role", "menuitemcheckbox"),
        withAttribute(all, "role", "group"),
        withAttribute(all, "role", "menuitemradio"),
      ]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("dims the disabled item, tints the destructive one and marks the checked ones", () =>
    Effect.gen(function* () {
      const all = yield* page("actions");
      const disabled = tokens(stylex.attrs(control.disabled));
      const radios = all.filter((element) => element.attributes.get("role") === "menuitemradio");
      const checkbox = withAttribute(all, "role", "menuitemcheckbox");

      expect(item(all, "Print").classes).toEqual(expect.arrayContaining([...disabled]));
      expect(item(all, "Rename").classes).not.toEqual(expect.arrayContaining([...disabled]));
      expect(has(item(all, "Delete"), tones.danger)).toBe(true);
      expect(has(item(all, "Rename"), tones.danger)).toBe(false);
      // The checked item and the picked radio hold a mark; the other radio none.
      expect(
        all.some((element) => element.ancestors[0] === checkbox && element.tag === "span"),
      ).toBe(true);
      expect(
        radios.map((radio) =>
          all.some((element) => element.ancestors[0] === radio && element.tag === "span"),
        ),
      ).toEqual([true, false]);
    }),
  );

  it.effect("draws the filter as a field, with its clear button while there is a query", () =>
    Effect.gen(function* () {
      const empty = yield* page("commands");
      const typed = yield* page("commands", "save");
      const input = withAttribute(empty, "aria-label", "Filter commands");

      expect(input.tag).toBe("input");
      expect(input.classes).not.toEqual([]);
      expect(empty.filter(({ tag }) => tag === "button").length).toBeLessThan(
        typed.filter(({ tag }) => tag === "button").length,
      );
    }),
  );
});

describe("Menubar", () => {
  it.effect("draws the bar with its triggers, the open one held", () =>
    Effect.gen(function* () {
      const { html } = yield* HtmlServer.renderToHtml(EditorBar, { open: "edit" });
      const all = elements(html);
      const bar = withAttribute(all, "role", "menubar");
      const file = withText(all, "File");
      const edit = withText(all, "Edit");

      expect(bar.classes).not.toEqual([]);
      expect(file.ancestors).toContain(bar);
      expect(edit.classes).not.toEqual(file.classes);
    }),
  );

  it.effect("stands a vertical bar's menus in a column", () =>
    Effect.gen(function* () {
      const across = withAttribute(
        elements((yield* HtmlServer.renderToHtml(EditorBar, { open: null })).html),
        "role",
        "menubar",
      );

      const down = withAttribute(
        elements(
          (yield* HtmlServer.renderToHtml(EditorBar, { open: null, orientation: "vertical" })).html,
        ),
        "role",
        "menubar",
      );

      expect(down.classes).not.toEqual(across.classes);
      expect(down.attributes.get("aria-orientation")).toBe("vertical");
    }),
  );
});
