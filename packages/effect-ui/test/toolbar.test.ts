// Toolbar on the server, with no browser: its buttons, its link, its input and its separator.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarRoot,
  ToolbarSeparator,
} from "../src/components/toolbar.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, type Rendered } from "./html.ts";

const editor = (
  options: {
    readonly orientation?: "horizontal" | "vertical";
    readonly disabled?: boolean;
    readonly size?: "sm" | "lg";
  } = {},
) =>
  drawn((h: Html.H<Message>) =>
    Toolbar(h, {
      props: {
        orientation: options.orientation,
        disabled: options.disabled,
        items: [
          { value: "undo", disabled: true },
          { value: "bold" },
          { value: "italic" },
          { value: "find" },
          { value: "help" },
        ],
        groups: [{ value: "marks" }],
      },
      view: (toolbar) =>
        ToolbarRoot(h, toolbar, { size: options.size })
          .attr("aria-label", "Formatting")
          .children(
            ToolbarButton(h, toolbar, "undo", { onPress: done() }).children("Undo"),
            ToolbarSeparator(h, toolbar),
            ToolbarGroup(h, toolbar, "marks")
              .attr("aria-label", "Marks")
              .children(
                ToolbarButton(h, toolbar, "bold").children("Bold"),
                ToolbarButton(h, toolbar, "italic", { variant: "outline" }).children("Italic"),
              ),
            ToolbarInput(h, toolbar, "find", { props: { value: "" }, onUpdate: done }).attr(
              "aria-label",
              "Find",
            ),
            ToolbarLink(h, toolbar, "help").attr("href", "/help").children("Help"),
          ),
    }),
  );

const separatorOf = (all: ReadonlyArray<Rendered>) => withAttribute(all, "role", "separator");

describe("Toolbar", () => {
  it.effect("draws its items in the toolbar, one of them a tab stop", () =>
    Effect.gen(function* () {
      const all = yield* editor();
      const toolbar = withAttribute(all, "role", "toolbar");

      const items = [
        withText(all, "Undo"),
        withText(all, "Bold"),
        withText(all, "Italic"),
        withAttribute(all, "aria-label", "Find"),
        withText(all, "Help"),
      ];

      expect(toolbar.attributes.get("aria-label")).toBe("Formatting");
      expect(items.every((item) => item.ancestors.includes(toolbar))).toBe(true);
      expect(items.map(({ tag }) => tag)).toEqual(["button", "button", "button", "input", "a"]);
      expect(items.filter(({ attributes }) => attributes.get("tabindex") === "0")).toHaveLength(1);
      expect(withText(all, "Bold").ancestors[0]).toBe(withAttribute(all, "aria-label", "Marks"));
      expect(valueOf(toolbar, "flex-wrap")).toBe("wrap");
    }),
  );

  it.effect("draws a button as a ghost Button unless it is given a variant", () =>
    Effect.gen(function* () {
      const all = yield* editor();

      expect(valueOf(withText(all, "Bold"), "background-color")).toBe("transparent");
      expect(valueOf(withText(all, "Italic"), "background-color")).not.toBe("transparent");
      // A link is a ghost button whose label starts where a button's does.
      expect(valueOf(withText(all, "Help"), "background-color")).toBe("transparent");
      expect(valueOf(withText(all, "Help"), "justify-content")).toBe("flex-start");
      expect(valueOf(withText(all, "Bold"), "justify-content")).toBe("center");
    }),
  );

  it.effect("dims the disabled item, which stays in the arrow keys' order", () =>
    Effect.gen(function* () {
      const all = yield* editor();
      const undo = withText(all, "Undo");

      expect(undo.attributes.get("aria-disabled")).toBe("true");
      expect(undo.attributes.has("disabled")).toBe(false);
      expect(valueOf(undo, "opacity")).toBe(".5");
      expect(properties(withText(all, "Bold"))).not.toContain("opacity");
    }),
  );

  it.effect("dims every item of a disabled toolbar, its input included", () =>
    Effect.gen(function* () {
      const all = yield* editor({ disabled: true });
      const find = withAttribute(all, "aria-label", "Find");

      expect(valueOf(withText(all, "Bold"), "opacity")).toBe(".5");
      expect(find.attributes.get("aria-disabled")).toBe("true");
      expect(find.attributes.has("readonly")).toBe(true);
      expect(valueOf(find, "opacity")).toBe(".5");
    }),
  );

  it.effect("gives the input the room the row leaves", () =>
    Effect.gen(function* () {
      const all = yield* editor();
      const [box] = withAttribute(all, "aria-label", "Find").ancestors;

      expect(valueOf(box ?? separatorOf(all), "flex-grow")).toBe("1");
      expect(valueOf(box ?? separatorOf(all), "flex-basis")).toBe("10rem");
    }),
  );

  it.effect("turns the toolbar into a column, and the separator across it, when vertical", () =>
    Effect.gen(function* () {
      const row = yield* editor();
      const column = yield* editor({ orientation: "vertical" });

      expect(separatorOf(row).attributes.get("aria-orientation")).toBe("vertical");
      expect(valueOf(separatorOf(row), "inline-size")).toBe("1px");
      expect(valueOf(separatorOf(row), "align-self")).toBe("center");
      expect(separatorOf(column).attributes.get("aria-orientation")).toBe("horizontal");
      expect(valueOf(separatorOf(column), "block-size")).toBe("1px");
      expect(properties(separatorOf(column))).not.toContain("inline-size");
      expect(valueOf(withAttribute(column, "role", "toolbar"), "flex-direction")).toBe("column");
      expect(valueOf(withAttribute(column, "aria-label", "Marks"), "flex-direction")).toBe(
        "column",
      );
      // A button of a column starts its label where the others do.
      expect(valueOf(withText(column, "Bold"), "justify-content")).toBe("flex-start");
    }),
  );

  it.effect("takes a size on the toolbar, for every control in it", () =>
    Effect.gen(function* () {
      const plain = withAttribute(yield* editor(), "role", "toolbar");
      const small = withAttribute(yield* editor({ size: "sm" }), "role", "toolbar");

      expect(small.classes).not.toEqual(plain.classes);
      expect(small.classes).toEqual(expect.arrayContaining([...plain.classes]));
    }),
  );
});
