// Menubar on the server, with no browser: the bar around its menus' triggers.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Button } from "../src/components/button.ts";
import { Menubar, MenubarRoot } from "../src/components/menubar.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { EditorBar } from "./usage/menubar.ts";

const editor = (open: string | null) =>
  drawn((h) => EditorBar(h, open, { opened: done, closed: done, picked: done }));

const bar = (orientation: "horizontal" | "vertical" | undefined) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Menubar(h, {
        props: { orientation },
        view: (menubar) => MenubarRoot(h, menubar).children(Button(h).children("File")),
      }),
    ),
    (all) => withAttribute(all, "role", "menubar"),
  );

describe("Menubar", () => {
  it.effect("draws the bar around its menus' triggers, with an edge and a fill of its own", () =>
    Effect.gen(function* () {
      const all = yield* editor(null);
      const root = withAttribute(all, "role", "menubar");

      expect(root.attributes.get("aria-label")).toBe("Editor");
      expect(within(all, root)).toContain(withText(all, "File"));
      expect(within(all, root)).toContain(withText(all, "Edit"));
      expect(valueOf(root, "display")).toBe("flex");
      // Its hairline is a layer of its shadow, under the ring it draws while it is the tab stop.
      expect(properties(root)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow", "outline-style"]),
      );
    }),
  );

  it.effect("lists an open menu's items in a popup inside the bar", () =>
    Effect.gen(function* () {
      const all = yield* editor("file");
      const root = withAttribute(all, "role", "menubar");
      const item = withText(all, "Open…");

      expect(item.attributes.get("role")).toBe("menuitem");
      expect(within(all, root)).toContain(item);
      expect(withText(all, "File").attributes.get("aria-expanded")).toBe("true");
      expect(withText(all, "Edit").attributes.get("aria-expanded")).toBe("false");
    }),
  );

  it.effect("stands its menus in a row, or under each other when vertical", () =>
    Effect.gen(function* () {
      const row = yield* bar(undefined);
      const horizontal = yield* bar("horizontal");
      const column = yield* bar("vertical");

      expect(valueOf(row, "flex-direction")).toBeUndefined();
      expect(horizontal.classes).toEqual(row.classes);
      expect(valueOf(column, "flex-direction")).toBe("column");
      expect(valueOf(column, "align-items")).toBe("stretch");
      expect(valueOf(row, "align-items")).toBe("center");
    }),
  );
});
