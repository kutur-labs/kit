// Toolbar on the server, with no browser: its buttons, link, input and separator, each in a look,
// and the disabled ones dimmed.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { buttonStyles } from "../src/components/button.ts";
import { control, rule } from "../src/design/looks.ts";
import { Editor } from "./app/editor.ts";
import { elements, has, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Editor.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Editor, props), ({ html }) => elements(html));

const toolbarOf = (all: ReadonlyArray<Rendered>) => withAttribute(all, "role", "toolbar");

const dimmed = tokens(stylex.attrs(control.disabled));

describe("Toolbar", () => {
  it.effect("draws its items in the toolbar, each in a look, one of them a tab stop", () =>
    Effect.gen(function* () {
      const all = yield* page({ current: "#drafts" });
      const toolbar = toolbarOf(all);

      const separator = all.find(
        (element) =>
          element.attributes.get("role") === "separator" && element.ancestors[0] === toolbar,
      );

      const items = [
        withText(all, "Bold"),
        withText(all, "Undo"),
        withAttribute(all, "aria-label", "More"),
        withText(all, "Help"),
        withAttribute(all, "aria-label", "Find"),
      ];

      expect(toolbar.attributes.get("aria-label")).toBe("Formatting");
      expect(separator?.attributes.get("aria-orientation")).toBe("vertical");
      expect(items.map(({ attributes }) => attributes.get("tabindex"))).toEqual([
        "0",
        "-1",
        "-1",
        "-1",
        "-1",
      ]);

      for (const element of [toolbar, separator, ...items]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("draws a button as a ghost Button, and dims the disabled item", () =>
    Effect.gen(function* () {
      const all = yield* page({ current: "#drafts" });
      const undo = withText(all, "Undo");

      expect(withText(all, "Bold").classes).toEqual(
        expect.arrayContaining([
          ...tokens(stylex.attrs(buttonStyles({ variant: "ghost", icon: "start" }))),
        ]),
      );
      expect(undo.attributes.get("aria-disabled")).toBe("true");
      expect(undo.classes).toEqual(expect.arrayContaining([...dimmed]));
      expect(withText(all, "Bold").classes).not.toEqual(expect.arrayContaining([...dimmed]));
    }),
  );

  it.effect("dims every item of a disabled toolbar, its input included", () =>
    Effect.gen(function* () {
      const all = yield* page({ current: "#drafts", disabled: true });
      const find = withAttribute(all, "aria-label", "Find");

      expect(withText(all, "Bold").classes).toEqual(expect.arrayContaining([...dimmed]));
      // It stays in the arrow keys' order, read-only.
      expect(find.attributes.get("aria-disabled")).toBe("true");
      expect(find.attributes.has("readonly")).toBe(true);
      expect(find.classes).toEqual(expect.arrayContaining([...dimmed]));
    }),
  );

  it.effect("turns the separator across a vertical toolbar", () =>
    Effect.gen(function* () {
      const row = yield* page({ current: "#drafts" });
      const column = yield* page({ current: "#drafts", orientation: "vertical" });

      const separatorOf = (all: ReadonlyArray<Rendered>) =>
        all.find(
          (element) =>
            element.attributes.get("role") === "separator" &&
            element.ancestors[0] === toolbarOf(all),
        );

      expect(separatorOf(column)?.attributes.get("aria-orientation")).toBe("horizontal");
      // A hairline across the toolbar's direction: under the items of a column, between a row's.
      expect(has(separatorOf(column), rule.horizontal)).toBe(true);
      expect(has(separatorOf(column), rule.vertical)).toBe(false);
      expect(has(separatorOf(row), rule.vertical)).toBe(true);
      expect(has(separatorOf(row), rule.horizontal)).toBe(false);
    }),
  );
});
