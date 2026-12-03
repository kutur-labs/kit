// Select on the server, with no browser: the trigger and the list `SelectContent` draws, as the
// HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field, motion, sizes } from "../src/design/looks.ts";
import { Region } from "./app/region.ts";
import { elements, has, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Region.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Region, props), ({ html }) => elements(html));

const closed: Props = { open: false, value: "fra1", aligned: false };

const open: Props = { ...closed, open: true };

const trigger = (all: ReadonlyArray<Rendered>) => withAttribute(all, "role", "combobox");

const list = (all: ReadonlyArray<Rendered>) => withAttribute(all, "role", "listbox");

// The trigger shows the selected label too, so an option is found by its role.
const option = (all: ReadonlyArray<Rendered>, label: string) => {
  const item = all.find(
    (element) =>
      element.attributes.get("role") === "option" &&
      all.some((inner) => inner.ancestors[0] === element && inner.text === label),
  );

  if (item === undefined) throw new Error(`No option is labelled "${label}".`);

  return item;
};

// The elements directly inside one.
const inside = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors[0] === parent);

describe("Select", () => {
  it.effect("draws the list in the positioner, with every element in a look", () =>
    Effect.gen(function* () {
      const all = yield* page(open);
      const positioner = withAttribute(all, "popover", "manual");
      const heading = withText(all, "Europe");
      const group = heading.ancestors[0];
      const frankfurt = option(all, "Frankfurt");

      expect(list(all).ancestors[0]).toBe(positioner);
      expect(group?.attributes.get("role")).toBe("group");
      expect(group?.ancestors[0]).toBe(list(all));
      expect(frankfurt.ancestors[0]).toBe(group);
      // An item outside the group is the list's own child, as the separator before it is.
      expect(option(all, "Tokyo").ancestors[0]).toBe(list(all));

      const separator = inside(all, list(all)).find(
        (element) => element.attributes.get("role") === "presentation",
      );

      for (const element of [
        withText(all, "Region"),
        trigger(all),
        ...inside(all, trigger(all)),
        positioner,
        list(all),
        group,
        heading,
        separator,
        frankfurt,
        ...inside(all, frankfurt),
      ]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("ticks the selected item, and dims a disabled one", () =>
    Effect.gen(function* () {
      const all = yield* page(open);
      const dimmed = tokens(stylex.attrs(control.disabled));

      const marks = (label: string) =>
        all.filter(({ tag, ancestors }) => tag === "svg" && ancestors.includes(option(all, label)));

      expect(marks("Frankfurt")).toHaveLength(1);
      expect(marks("Paris")).toHaveLength(0);
      expect(option(all, "Tokyo").classes).toEqual(expect.arrayContaining([...dimmed]));
      expect(option(all, "Paris").classes).not.toEqual(expect.arrayContaining([...dimmed]));
    }),
  );

  it.effect("keeps the trigger's edge and turns its chevron over while the list shows", () =>
    Effect.gen(function* () {
      const resting = yield* page(closed);
      const showing = yield* page(open);

      const chevron = (all: ReadonlyArray<Rendered>) =>
        withAttribute(inside(all, trigger(all)), "aria-hidden", "true");

      expect(has(trigger(showing), field.held)).toBe(true);
      expect(has(trigger(resting), field.held)).toBe(false);
      expect(has(chevron(showing), motion.turned)).toBe(true);
      expect(has(chevron(resting), motion.turned)).toBe(false);
      // The list's own elements are in the page while it is closed, and the popover is not shown.
      expect(trigger(resting).attributes.get("aria-expanded")).toBe("false");
    }),
  );

  it.effect("mutes the placeholder, dims a disabled trigger and sizes it", () =>
    Effect.gen(function* () {
      const value = (all: ReadonlyArray<Rendered>) => withAttribute(all, "data-select-value");
      const chosen = yield* page(closed);
      const empty = yield* page({ ...closed, value: null });
      const disabled = yield* page({ ...closed, disabled: true });
      const small = yield* page({ ...closed, size: "sm" });

      expect(value(empty).text).toBe("Pick a region");
      expect(value(empty).classes).not.toEqual(value(chosen).classes);
      expect(trigger(disabled).classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(control.disabled))]),
      );
      expect(has(trigger(small), sizes.sm)).toBe(true);
      expect(has(trigger(chosen), sizes.sm)).toBe(false);
    }),
  );

  it.effect("starts the list at the look it enters from, without the scale over its trigger", () =>
    Effect.gen(function* () {
      const below = list(yield* page(open));
      const over = list(yield* page({ ...open, aligned: true }));

      expect(below.attributes.has("data-starting-style")).toBe(true);
      expect(below.classes).toEqual(expect.arrayContaining([...tokens(stylex.attrs(motion.away))]));
      // effect/ui/kit measures a list laid over its trigger on its first frame, so it only fades.
      expect(over.attributes.get("data-side")).toBe("none");
      expect(over.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(motion.away, motion.unscaled))]),
      );
      expect(over.classes).not.toEqual(below.classes);
    }),
  );
});
