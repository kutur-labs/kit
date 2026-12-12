// Combobox on the server, with no browser: the field around the input and its buttons, the
// chips, and the list `ComboboxContent` draws.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxClear,
  ComboboxContent,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "../src/components/combobox.ts";
import { Field } from "../src/components/field.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import {
  added,
  properties,
  rules,
  type Rendered,
  valueOf,
  withAttribute,
  within,
  withText,
} from "./html.ts";
import { City } from "./usage/combobox.ts";

const city = (model: Parameters<typeof City<Message>>[1]) =>
  drawn((h) => City(h, model, { opened: did, closed: did, picked: done, typed: done }));

const closed = { open: false, cities: [], text: "" };

const named = (all: ReadonlyArray<Rendered>) => ({
  all,
  input: withAttribute(all, "role", "combobox"),
  group: withAttribute(all, "data-combobox-group"),
  clear: withAttribute(all, "aria-label", "Clear the city"),
  trigger: withAttribute(all, "aria-label", "Show the cities"),
});

const items = [
  { value: "gdansk", label: "Gdańsk", group: "North" },
  { value: "krakow", label: "Kraków", group: "South" },
  { value: "wroclaw", label: "Wrocław", group: "South", disabled: true },
] as const;

const events = {
  RequestedOpen: done,
  RequestedClose: done,
  Picked: done,
  RequestedInputValue: done,
  Highlighted: () => undefined,
  Settled: () => undefined,
};

// A combobox that holds several values, with a chip for each.
const several = (
  props: { readonly disabled?: boolean },
  options: Parameters<typeof ComboboxInputGroup<Message>>[2] = {},
) =>
  drawn((h: Html.H<Message>) =>
    Combobox(h, {
      props: {
        open: false,
        multiple: true,
        value: ["gdansk", "krakow"],
        inputValue: "",
        items,
        ...props,
      },
      onEmit: events,
      view: (combobox) =>
        ComboboxInputGroup(h, combobox, options).children(
          ComboboxChips(h, combobox).children(
            items.slice(0, 2).map((item) => ComboboxChip(h, combobox, item).key(item.value)),
            ComboboxInput(h, combobox),
          ),
          ComboboxTrigger(h, combobox),
        ),
    }),
  );

describe("Combobox", () => {
  it.effect("draws the field around the input, the clear button and the trigger, in a row", () =>
    Effect.gen(function* () {
      const { all, input, group, clear, trigger } = named(yield* city(closed));

      expect(valueOf(group, "display")).toBe("flex");
      expect(properties(group)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      // The input draws nothing of its own: the group is the field.
      expect(valueOf(input, "background-color")).toBe("transparent");
      expect(valueOf(input, "outline-style")).toBe("none");
      expect([input, clear, trigger].map((each) => each.ancestors[0])).toEqual([
        group,
        group,
        group,
      ]);
      expect(trigger.attributes.get("tabindex")).toBe("-1");
      expect(withText(all, "City").attributes.get("id")).toBe(
        input.attributes.get("aria-labelledby"),
      );
    }),
  );

  it.effect("keeps the clear button's place and hides it until there is something to clear", () =>
    Effect.gen(function* () {
      const empty = named(yield* city(closed));
      const filled = named(yield* city({ open: false, cities: ["lis"], text: "Lisbon" }));

      expect(empty.clear.attributes.has("data-visible")).toBe(false);
      expect(filled.clear.attributes.has("data-visible")).toBe(true);
      expect(valueOf(empty.clear, "visibility")).toBe("hidden");
      expect(
        rules(empty.clear)
          .filter(({ declares }) => declares.includes("visibility:visible"))
          .map(({ when }) => when),
      ).toEqual([":where([data-visible])"]);
      // No prop says so: the state is effect/ui/kit's alone.
      expect(filled.clear.classes).toEqual(empty.clear.classes);
    }),
  );

  it.effect("keeps the field's edge and turns the chevron over while the list shows", () =>
    Effect.gen(function* () {
      const shut = named(yield* city(closed));
      const open = named(yield* city({ ...closed, open: true }));

      const chevron = ({ all, trigger }: typeof open) =>
        within(all, trigger).find(({ tag }) => tag === "span");

      expect(open.group.classes).not.toEqual(shut.group.classes);
      expect(properties(open.group)).toEqual(properties(shut.group));
      expect(valueOf(chevron(open) ?? open.trigger, "rotate")).toBe("180deg");
      expect(properties(chevron(shut) ?? shut.trigger)).not.toContain("rotate");
    }),
  );

  it.effect(
    "draws the list in its positioner at the look it enters from, with a tick on the value",
    () =>
      Effect.gen(function* () {
        const { all } = named(yield* city({ open: true, cities: ["lis"], text: "Lisbon" }));
        const list = withAttribute(all, "role", "listbox");
        const popup = list.ancestors[0];
        const options = all.filter((element) => element.attributes.get("role") === "option");

        const ticks = options.map(
          (option) => within(all, option).filter(({ tag }) => tag === "svg").length,
        );

        expect(popup?.ancestors[0]?.attributes.get("popover")).toBe("manual");
        expect(popup === undefined ? undefined : valueOf(popup, "opacity")).toBe("0");
        expect(popup === undefined ? [] : properties(popup)).toEqual(
          expect.arrayContaining(["box-shadow", "max-block-size", "overflow-block"]),
        );
        expect(options.map((option) => within(all, option)[0]?.text)).toEqual([
          "Berlin",
          "Lisbon",
          "Warsaw",
        ]);
        expect(ticks).toEqual([0, 1, 0]);
        // The list has items, so the message of an empty one is not drawn.
        expect(all.some((element) => element.text === "No city matches.")).toBe(false);
      }),
  );

  it.effect("draws a chip for each value before the input, each with a cross that removes it", () =>
    Effect.gen(function* () {
      const all = yield* several({});
      const input = withAttribute(all, "role", "combobox");
      const chips = all.filter((element) => element.attributes.has("data-combobox-chip"));
      const remove = withAttribute(all, "aria-label", "Remove Gdańsk");
      const [chip] = chips;

      if (chip === undefined) throw new Error("The combobox drew no chip.");

      expect(chips.map(({ text }) => text)).toEqual(["Gdańsk", "Kraków"]);
      expect(chip.ancestors[0]).toBe(input.ancestors[0]);
      expect(remove.ancestors[0]).toBe(chip);
      expect(remove.attributes.get("tabindex")).toBe("-1");
      // The cross is a square as tall as the chip.
      expect(valueOf(remove, "min-inline-size")).toBe(valueOf(chip, "block-size"));
      expect(valueOf(remove, "min-block-size")).toBe(valueOf(chip, "block-size"));
      // Among chips the input is a chip's height, and wraps once little room is left.
      expect(valueOf(input, "block-size")).toBe(valueOf(chip, "block-size"));
      expect(valueOf(input, "flex-basis")).toBe("4rem");
    }),
  );

  it.effect("holds chips 4px off the field's edge, and edges an invalid field", () =>
    Effect.gen(function* () {
      const one = named(yield* city(closed)).group;
      const many = withAttribute(yield* several({}), "data-combobox-group");
      const invalid = withAttribute(yield* several({}, { invalid: true }), "data-combobox-group");

      expect(valueOf(many, "padding-inline-start")).toBe(".25rem");
      expect(valueOf(one, "padding-inline-start")).not.toBe(".25rem");
      expect(invalid.classes).not.toEqual(many.classes);
      // Besides, it themes the ring's color token with the danger color: one custom property more.
      expect(added(invalid, many)).toEqual([expect.stringMatching(/^--/)]);
      expect(added(many, invalid)).toEqual([]);
    }),
  );

  it.effect("dims a disabled field and disables its input and its trigger", () =>
    Effect.gen(function* () {
      const enabled = yield* several({});
      const disabled = yield* several({ disabled: true });
      const group = (all: ReadonlyArray<Rendered>) => withAttribute(all, "data-combobox-group");

      expect(valueOf(group(disabled), "opacity")).toBe(".5");
      expect(properties(group(enabled))).not.toContain("opacity");
      expect(withAttribute(disabled, "role", "combobox").attributes.has("disabled")).toBe(true);
      expect(withAttribute(disabled, "data-combobox-trigger").attributes.has("disabled")).toBe(
        true,
      );
    }),
  );

  it.effect("dims a disabled item, heads a group and takes a field's control as `part`", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Field(h, {
          props: { invalid: true },
          view: (field) =>
            Combobox(h, {
              props: { open: true, value: null, inputValue: "", items },
              onEmit: events,
              view: (combobox) =>
                h.div.children(
                  ComboboxInputGroup(h, combobox).children(
                    ComboboxInput(h, combobox, { part: field.control }),
                    ComboboxClear(h, combobox),
                  ),
                  ComboboxContent(h, combobox).children(
                    ComboboxList(h, combobox).children(
                      ["North", "South"].map((name) =>
                        ComboboxGroup(h, combobox, name)
                          .key(name)
                          .children(
                            ComboboxGroupLabel(h, combobox, name).children(name),
                            items.flatMap((item) =>
                              item.group === name ? [ComboboxItem(h, combobox, item)] : [],
                            ),
                          ),
                      ),
                    ),
                  ),
                ),
            }),
        }),
      );

      const option = (label: string) => withText(all, label).ancestors[0];
      const south = withText(all, "South");

      expect(withAttribute(all, "role", "combobox").attributes.get("aria-invalid")).toBe("true");
      expect(valueOf(option("Wrocław") ?? south, "opacity")).toBe(".5");
      expect(properties(option("Kraków") ?? south)).not.toContain("opacity");
      expect(south.ancestors[0]?.attributes.get("aria-labelledby")).toBe(
        south.attributes.get("id"),
      );
      // A clear button with no name of the caller's takes effect/ui/kit's.
      expect(all.some((element) => element.attributes.get("aria-label") === "Clear")).toBe(true);
    }),
  );
});
