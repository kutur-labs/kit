// Autocomplete on the server, with no browser: the field around the input and its buttons, and
// the list of suggestions.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Autocomplete,
  AutocompleteClear,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteStatus,
  AutocompleteTrigger,
} from "../src/components/autocomplete.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { added, properties, rules, valueOf, withAttribute, within, withText } from "./html.ts";
import { Tag } from "./usage/autocomplete.ts";

const tags = [
  { value: "bug", label: "bug" },
  { value: "build", label: "build", disabled: true },
  { value: "docs", label: "docs" },
] as const;

const field = (
  props: { readonly open: boolean; readonly value: string; readonly disabled?: boolean },
  options: Parameters<typeof AutocompleteInputGroup<Message>>[2] = {},
) =>
  drawn((h: Html.H<Message>) =>
    Autocomplete(h, {
      props: { items: tags, ...props },
      onEmit: {
        RequestedOpen: done,
        RequestedClose: done,
        Updated: done,
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (autocomplete) =>
        h.div.children(
          AutocompleteInputGroup(h, autocomplete, options).children(
            AutocompleteInput(h, autocomplete),
            AutocompleteClear(h, autocomplete, { label: "Clear the tag" }),
            AutocompleteTrigger(h, autocomplete, { label: "Show the tags" }),
          ),
          AutocompleteContent(h, autocomplete).children(
            AutocompleteEmpty(h, autocomplete).children("No tag matches."),
            AutocompleteList(h, autocomplete).children(
              autocomplete.items.map((item) => AutocompleteItem(h, autocomplete, item)),
            ),
            AutocompleteStatus(h, autocomplete).children(`${autocomplete.items.length} tags`),
          ),
        ),
    }),
  );

describe("Autocomplete", () => {
  it.effect("draws the field around the input, named by its label, and the suggestions", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) =>
        Tag(h, { open: true, text: "" }, { opened: did, closed: did, updated: done }),
      );

      const input = withAttribute(all, "role", "combobox");
      const group = withAttribute(all, "data-combobox-group");
      const options = all.filter((element) => element.attributes.get("role") === "option");

      expect(input.ancestors[0]).toBe(group);
      expect(valueOf(input, "background-color")).toBe("transparent");
      expect(properties(group)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      expect(withText(all, "Tag").attributes.get("id")).toBe(
        input.attributes.get("aria-labelledby"),
      );
      expect(options.map((option) => within(all, option)[0]?.text)).toEqual([
        "bug",
        "docs",
        "feature",
      ]);
      // Nothing is selected: no option holds a tick.
      expect(
        options.flatMap((option) => within(all, option)).some(({ tag }) => tag === "svg"),
      ).toBe(false);
    }),
  );

  it.effect("keeps the field's edge and turns the chevron over while the list shows", () =>
    Effect.gen(function* () {
      const shut = yield* field({ open: false, value: "b" });
      const open = yield* field({ open: true, value: "b" });
      const group = (all: typeof open) => withAttribute(all, "data-combobox-group");

      const chevron = (all: typeof open) =>
        within(all, withAttribute(all, "aria-label", "Show the tags")).find(
          ({ tag }) => tag === "span",
        );

      expect(group(open).classes).not.toEqual(group(shut).classes);
      expect(properties(group(open))).toEqual(properties(group(shut)));
      expect(valueOf(chevron(open) ?? group(open), "rotate")).toBe("180deg");
      expect(properties(chevron(shut) ?? group(shut))).not.toContain("rotate");
    }),
  );

  it.effect("hides the clear button in its place until there is text, and reports a count", () =>
    Effect.gen(function* () {
      const empty = yield* field({ open: true, value: "" });
      const typed = yield* field({ open: true, value: "b" });
      const clear = (all: typeof empty) => withAttribute(all, "aria-label", "Clear the tag");

      expect(clear(empty).attributes.has("data-visible")).toBe(false);
      expect(clear(typed).attributes.has("data-visible")).toBe(true);
      expect(valueOf(clear(empty), "visibility")).toBe("hidden");
      expect(
        rules(clear(empty))
          .filter(({ declares }) => declares.includes("visibility:visible"))
          .map(({ when }) => when),
      ).toEqual([":where([data-visible])"]);
      expect(withText(typed, "2 tags").attributes.get("role")).toBe("status");
    }),
  );

  it.effect("starts the popup at the look it enters from, and dims a disabled suggestion", () =>
    Effect.gen(function* () {
      const all = yield* field({ open: true, value: "b" });
      const popup = withAttribute(all, "role", "listbox").ancestors[0];
      const option = (label: string) => withText(all, label).ancestors[0] ?? withText(all, label);

      expect(popup === undefined ? undefined : valueOf(popup, "opacity")).toBe("0");
      expect(popup?.ancestors[0]?.attributes.get("popover")).toBe("manual");
      expect(valueOf(option("build"), "opacity")).toBe(".5");
      expect(properties(option("bug"))).not.toContain("opacity");
    }),
  );

  it.effect("edges an invalid field, dims a disabled one and sizes it", () =>
    Effect.gen(function* () {
      const group = (all: Effect.Success<ReturnType<typeof field>>) =>
        withAttribute(all, "data-combobox-group");

      const plain = group(yield* field({ open: false, value: "" }));
      const invalid = group(yield* field({ open: false, value: "" }, { invalid: true }));
      const disabled = group(yield* field({ open: false, value: "", disabled: true }));
      const large = group(yield* field({ open: false, value: "" }, { size: "lg" }));

      expect(invalid.classes).not.toEqual(plain.classes);
      // Besides, it themes the ring's color token with the danger color: one custom property more.
      expect(added(invalid, plain)).toEqual([expect.stringMatching(/^--/)]);
      expect(added(plain, invalid)).toEqual([]);
      expect(valueOf(disabled, "opacity")).toBe(".5");
      expect(properties(plain)).not.toContain("opacity");
      expect(properties(large).length).toBeGreaterThan(properties(plain).length);
    }),
  );
});
