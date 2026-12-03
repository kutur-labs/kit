// Combobox and Autocomplete on the server, with no browser: the field around the input and its
// buttons, the chips, and the list `ComboboxContent` draws, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, frame, list, motion } from "../src/design/looks.ts";
import { City } from "./app/city.ts";
import { Tags } from "./app/tags.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof City.props.Type;

const closed: Props = { open: false, values: [], text: "" };

const city = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(City, props), ({ html }) => {
    const all = elements(html);
    const input = withAttribute(all, "role", "combobox");

    return {
      all,
      input,
      group: withAttribute(all, "data-combobox-group"),
      clear: withAttribute(all, "aria-label", "Clear the city"),
      trigger: withAttribute(all, "aria-label", "Show the cities"),
    };
  });

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  element !== undefined &&
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

// Whether a look reaches an element: a later look in the same call may replace some of its
// properties, as a state does.
const some = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  element !== undefined &&
  tokens(stylex.attrs(look)).some((token) => element.classes.includes(token));

// The option whose text is `label`.
const option = (all: ReadonlyArray<Rendered>, label: string) => {
  const found = all.find(
    (element) =>
      element.attributes.get("role") === "option" &&
      all.some((inner) => inner.ancestors[0] === element && inner.text === label),
  );

  if (found === undefined) throw new Error(`No option is labelled "${label}".`);

  return found;
};

describe("Combobox", () => {
  it.effect("draws the field around the input, the clear button and the trigger, in a row", () =>
    Effect.gen(function* () {
      const { input, group, clear, trigger } = yield* city(closed);

      expect(has(group, frame.box)).toBe(true);
      expect(has(input, frame.input)).toBe(true);
      expect(input.ancestors).toContain(group);
      expect(clear.ancestors[0]).toBe(group);
      expect(trigger.ancestors[0]).toBe(group);
      // The clear button is drawn with nothing to clear, so the text's room is the same.
      expect(clear.attributes.has("data-visible")).toBe(false);
      expect(trigger.attributes.get("tabindex")).toBe("-1");
      expect(has(group, frame.held)).toBe(false);
    }),
  );

  it.effect("keeps the field's edge held, turns the chevron and draws the list while open", () =>
    Effect.gen(function* () {
      const shut = yield* city(closed);
      const open = yield* city({ ...closed, open: true, values: ["poznan"], text: "Poznań" });

      const chevron = (all: ReadonlyArray<Rendered>, trigger: Rendered) =>
        all.find((element) => element.ancestors[0] === trigger);

      expect(has(open.group, frame.held)).toBe(true);
      expect(has(chevron(open.all, open.trigger), motion.turned)).toBe(true);
      expect(has(chevron(shut.all, shut.trigger), motion.turned)).toBe(false);
      expect(open.clear.attributes.has("data-visible")).toBe(true);

      const popup = withAttribute(open.all, "role", "listbox").ancestors[0];
      const poznan = option(open.all, "Poznań");

      // The popup's first frame: effect/ui/kit marks it, and the view draws it away.
      expect(some(popup, motion.pop)).toBe(true);
      expect(some(popup, list.box)).toBe(true);
      expect(has(poznan, list.item)).toBe(true);
      expect(poznan.attributes.get("aria-selected")).toBe("true");
      expect(has(option(open.all, "Wrocław"), control.disabled)).toBe(true);
      expect(has(withText(open.all, "North"), list.label)).toBe(true);
      // The list has items, so the message of an empty one is not drawn.
      expect(open.all.some((element) => element.text === "No city matches.")).toBe(false);
    }),
  );

  it.effect("draws a chip for each value before the input, and the danger edge when invalid", () =>
    Effect.gen(function* () {
      const { all, input, group } = yield* city({
        ...closed,
        multiple: true,
        values: ["gdansk", "krakow"],
        invalid: true,
      });

      const chips = all.filter((element) => element.attributes.has("data-combobox-chip"));
      const remove = withAttribute(all, "aria-label", "Remove Gdańsk");

      expect(chips.map((chip) => chip.text)).toEqual(["Gdańsk", "Kraków"]);
      expect(chips[0]?.ancestors[0]).toBe(input.ancestors[0]);
      expect(remove.ancestors[0]).toBe(chips[0]);
      expect(remove.attributes.get("tabindex")).toBe("-1");
      expect(chips.every((chip) => chip.classes.length > 0)).toBe(true);
      expect(has(group, frame.invalid)).toBe(true);
    }),
  );

  it.effect("dims a disabled field and disables its input and buttons", () =>
    Effect.gen(function* () {
      const { input, group, trigger } = yield* city({ ...closed, disabled: true });

      expect(has(group, control.disabled)).toBe(true);
      expect(input.attributes.has("disabled")).toBe(true);
      expect(trigger.attributes.has("disabled")).toBe(true);
    }),
  );
});

describe("Autocomplete", () => {
  it.effect("draws the field around an icon, the input and its buttons, and a count", () =>
    Effect.gen(function* () {
      const { html } = yield* HtmlServer.renderToHtml(Tags, { open: true, text: "pr" });
      const all = elements(html);
      const group = withAttribute(all, "data-combobox-group");
      const input = withAttribute(all, "role", "combobox");

      expect(some(group, frame.box)).toBe(true);
      expect(has(input, frame.input)).toBe(true);
      expect(withAttribute(all, "aria-label", "Clear the tag").ancestors[0]).toBe(group);
      expect(group.attributes.has("data-popup-open")).toBe(true);
      expect(has(group, frame.held)).toBe(true);
      expect(withText(all, "3 of 6 tags").attributes.get("role")).toBe("status");
    }),
  );
});
