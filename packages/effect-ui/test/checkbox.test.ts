// Checkbox on the server, with no browser: the box, its indicator and its mark in each state.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Checkbox, CheckboxRoot } from "../src/components/checkbox.ts";
import { Field } from "../src/components/field.ts";
import { done, drawn, type Message } from "./draw.ts";
import {
  added,
  properties,
  type Rendered,
  valueOf,
  valuesWhen,
  withAttribute,
  within,
} from "./html.ts";
import { Terms } from "./usage/checkbox.ts";

type Props = Parameters<typeof Checkbox<Message, never>>[1]["props"];

const box = (props: Props, options: Parameters<typeof CheckboxRoot<Message>>[2] = {}) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Checkbox(h, {
        props,
        onEmit: { Toggled: done },
        view: (checkbox) => CheckboxRoot(h, checkbox, options),
      }),
    ),
    (all) => ({ all, root: withAttribute(all, "role", "checkbox") }),
  );

const markOf = (all: ReadonlyArray<Rendered>, root: Rendered) =>
  within(all, root)
    .find((element) => element.tag === "path")
    ?.attributes.get("d");

describe("Checkbox", () => {
  it.effect("draws the box with its indicator and mark inside, named by the label beside it", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) => Terms(h, false, done));
      const terms = withAttribute(all, "id", "terms");
      const [indicator] = within(all, terms).filter((element) => element.tag === "span");

      expect(terms.attributes.get("role")).toBe("checkbox");
      expect(indicator?.attributes.get("aria-hidden")).toBe("true");
      expect(withAttribute(all, "for", "terms").text).toBe("I accept the terms");
      // The row is a grid of the mark and its label.
      expect(
        terms.ancestors[0] === undefined ? undefined : valueOf(terms.ancestors[0], "display"),
      ).toBe("grid");
    }),
  );

  it.effect("fills a ticked box and shows its indicator, and a dash in a mixed one", () =>
    Effect.gen(function* () {
      const unticked = yield* box({ checked: false });
      const ticked = yield* box({ checked: true });
      const mixed = yield* box({ checked: false, indeterminate: true });

      const indicator = ({ all, root }: typeof ticked) =>
        within(all, root).find((element) => element.tag === "span");

      // A filled box is drawn in the system's selection colors under forced colors, and keeps no
      // colors of its own.
      expect(valuesWhen(ticked.root, "background-color", "(forced-colors:active)")).toEqual([
        "Highlight",
      ]);
      expect(valuesWhen(unticked.root, "background-color", "(forced-colors:active)")).toEqual([]);
      expect(properties(ticked.root)).not.toContain("forced-color-adjust");
      expect(valueOf(ticked.root, "background-color")).not.toBe(
        valueOf(unticked.root, "background-color"),
      );
      expect(indicator(ticked)?.classes).not.toEqual(indicator(unticked)?.classes);
      expect(mixed.root.attributes.get("aria-checked")).toBe("mixed");
      expect(valuesWhen(mixed.root, "background-color", "(forced-colors:active)")).toEqual([
        "Highlight",
      ]);
      expect(markOf(mixed.all, mixed.root)).not.toBe(markOf(ticked.all, ticked.root));
    }),
  );

  it.effect("dims a disabled box, marks a read-only one and edges an invalid one", () =>
    Effect.gen(function* () {
      const plain = yield* box({ checked: true });
      const disabled = yield* box({ checked: true, disabled: true });
      const readOnly = yield* box({ checked: true, readOnly: true });
      const invalid = yield* box({ checked: true }, { invalid: true });

      expect(properties(plain.root)).not.toContain("opacity");
      expect(valueOf(disabled.root, "opacity")).toBe(".5");
      expect(disabled.root.attributes.has("disabled")).toBe(true);
      expect(valueOf(plain.root, "cursor")).toBe("pointer");
      expect(valueOf(readOnly.root, "cursor")).toBe("default");
      // The danger edge takes the place of a filled box's own, in the same properties.
      expect(invalid.root.classes).not.toEqual(plain.root.classes);
      // Besides, it themes the ring's color token with the danger color: one custom property more.
      expect(added(invalid.root, plain.root)).toEqual([expect.stringMatching(/^--/)]);
      expect(added(plain.root, invalid.root)).toEqual([]);
    }),
  );

  it.effect("goes through a field's control first, where it is given as `part`", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) =>
        Field(h, {
          props: { invalid: true },
          view: (field) =>
            Checkbox(h, {
              props: { checked: false },
              onEmit: { Toggled: done },
              view: (checkbox) => CheckboxRoot(h, checkbox, { part: field.control }),
            }),
        }),
      );

      const root = withAttribute(all, "role", "checkbox");

      // The field's part wrote its verdict, and the checkbox's its state.
      expect(root.attributes.get("aria-invalid")).toBe("true");
      expect(root.attributes.get("aria-checked")).toBe("false");
      expect(root.classes).not.toEqual([]);
    }),
  );
});
