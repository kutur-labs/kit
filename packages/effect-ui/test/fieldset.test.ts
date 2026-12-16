// Fieldset on the server, with no browser: the fieldset with its legend and the fields in it.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Fieldset, FieldsetLegend, FieldsetRoot } from "../src/components/fieldset.ts";
import { did, drawn } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, type Rendered } from "./html.ts";
import { Address } from "./usage/fieldset.ts";

const address = (locked: boolean) =>
  drawn((h) => Address(h, { street: "Floriańska 3", city: "Kraków", locked }, () => did));

const fieldset = (all: ReadonlyArray<Rendered>) => withAttribute(all, "aria-labelledby");

describe("Fieldset", () => {
  it.effect("draws a <fieldset> named by its legend, around the fields", () =>
    Effect.gen(function* () {
      const all = yield* address(false);
      const root = fieldset(all);
      const legend = withText(all, "Address");

      expect(root.tag).toBe("fieldset");
      expect(root.attributes.get("aria-labelledby")).toBe(legend.attributes.get("id"));
      expect(legend.ancestors[0]).toBe(root);
      // The fields are its children, each a field's root around its label.
      expect(all.filter(({ tag }) => tag === "label").map((label) => label.ancestors[1])).toEqual([
        root,
        root,
      ]);
    }),
  );

  it.effect(
    "takes the browser's frame off, and stands the fields further apart than their parts",
    () =>
      Effect.gen(function* () {
        const all = yield* address(false);
        const root = fieldset(all);
        const field = withText(all, "Street").ancestors[0];

        expect(valueOf(root, "border-style")).toBe("none");
        expect(valueOf(root, "padding-inline")).toBe("0");
        expect(valueOf(root, "min-inline-size")).toBe("0");
        expect(valueOf(root, "gap")).toBe("1.25rem");
        expect(field === undefined ? undefined : valueOf(field, "gap")).toBe(".375rem");
      }),
  );

  it.effect("indents the legend as a field's label, and sets it off by its weight", () =>
    Effect.gen(function* () {
      const all = yield* address(false);
      const legend = withText(all, "Address");
      const label = withText(all, "Street");

      expect(valueOf(legend, "padding-inline")).toBe(valueOf(label, "padding-inline"));
      expect(valueOf(legend, "font-size")).toBe(valueOf(label, "font-size"));
      expect(valueOf(legend, "font-weight")).toBe("500");
      expect(valueOf(label, "font-weight")).not.toBe("500");
    }),
  );

  it.effect("disables the fieldset and dims every control in it, and keeps the legend's look", () =>
    Effect.gen(function* () {
      const enabled = yield* address(false);
      const disabled = yield* address(true);
      const street = (all: ReadonlyArray<Rendered>) => withAttribute(all, "name", "street");

      expect(fieldset(disabled).attributes.has("disabled")).toBe(true);
      expect(fieldset(enabled).attributes.has("disabled")).toBe(false);
      expect(valueOf(street(disabled), "opacity")).toBe(".5");
      expect(properties(street(enabled))).not.toContain("opacity");
      // What the group is for still reads.
      expect(withText(disabled, "Address").classes).toEqual(withText(enabled, "Address").classes);
    }),
  );

  it.effect("sets the size of what it holds, where it is given one", () =>
    Effect.gen(function* () {
      const sized = (size?: "sm" | "lg") =>
        Effect.map(
          drawn((h) =>
            Fieldset(h, {
              view: (parts) =>
                FieldsetRoot(h, parts, { size }).children(
                  FieldsetLegend(h, parts).children("Contact"),
                ),
            }),
          ),
          (all) => properties(fieldset(all)),
        );

      const plain = yield* sized();
      const small = yield* sized("sm");
      const large = yield* sized("lg");

      // A size is a theme of the box: custom properties the fields inside read.
      const themed = small.filter((property) => !plain.includes(property));

      expect(themed).not.toEqual([]);
      expect(themed.every((property) => property.startsWith("--"))).toBe(true);
      expect(large).toEqual(small);
    }),
  );
});
