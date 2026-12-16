// Select on the server, with no browser: the trigger, the positioner and the list.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Select, SelectContent, SelectItem, SelectTrigger } from "../src/components/select.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { Region } from "./usage/select.ts";

const region = (model: { readonly open: boolean; readonly region: string | null }) =>
  drawn((h) => Region(h, model, { opened: did, closed: did, picked: done }));

const items = [
  { value: "a", label: "Apple" },
  { value: "b", label: "Banana" },
] as const;

const trigger = (
  props: { readonly disabled?: boolean },
  options: Parameters<typeof SelectTrigger<Message>>[2] = {},
) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Select(h, {
        props: { open: false, value: null, items, placeholder: "Pick a fruit", ...props },
        onEmit: {
          RequestedOpen: done,
          RequestedClose: done,
          Picked: done,
          Settled: () => undefined,
        },
        view: (select) =>
          h.div.children(
            SelectTrigger(h, select, options),
            SelectContent(h, select).children(items.map((item) => SelectItem(h, select, item))),
          ),
      }),
    ),
    (all) => withAttribute(all, "role", "combobox"),
  );

describe("Select", () => {
  it.effect("draws the list in the positioner, with an option for each item", () =>
    Effect.gen(function* () {
      const all = yield* region({ open: true, region: "fra1" });
      const list = withAttribute(all, "role", "listbox");
      const options = all.filter((element) => element.attributes.get("role") === "option");

      expect(list.ancestors[0]?.attributes.get("popover")).toBe("manual");
      expect(options.map((option) => within(all, option)[0]?.text)).toEqual([
        "Frankfurt",
        "Washington, D.C.",
        "Tokyo",
      ]);
      expect(options.every((option) => option.ancestors[0] === list)).toBe(true);
      // A raised surface that scrolls its items.
      expect(properties(list)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      expect(withText(all, "Region").attributes.get("id")).toBe(
        withAttribute(all, "role", "combobox").attributes.get("aria-labelledby"),
      );
    }),
  );

  it.effect("ticks the selected item, and dims a disabled one", () =>
    Effect.gen(function* () {
      const all = yield* region({ open: true, region: "fra1" });
      const options = all.filter((element) => element.attributes.get("role") === "option");
      const [selected, plain, disabled] = options;

      const ticks = (option: (typeof options)[number] | undefined) =>
        option === undefined ? [] : within(all, option).filter(({ tag }) => tag === "svg");

      expect(selected?.attributes.get("aria-selected")).toBe("true");
      expect(ticks(selected)).toHaveLength(1);
      expect(ticks(plain)).toHaveLength(0);
      expect(disabled === undefined ? undefined : valueOf(disabled, "opacity")).toBe(".5");
      expect(plain === undefined ? [] : properties(plain)).not.toContain("opacity");
    }),
  );

  it.effect("keeps the trigger's edge and turns its chevron over while the list shows", () =>
    Effect.gen(function* () {
      const closed = yield* region({ open: false, region: "fra1" });
      const open = yield* region({ open: true, region: "fra1" });
      const button = (all: typeof open) => withAttribute(all, "role", "combobox");

      const chevron = (all: typeof open) =>
        within(all, button(all)).find((element) => element.attributes.has("aria-hidden"));

      expect(button(open).classes).not.toEqual(button(closed).classes);
      expect(properties(chevron(closed) ?? button(closed))).not.toContain("rotate");
      expect(valueOf(chevron(open) ?? button(open), "rotate")).toBe("180deg");
    }),
  );

  it.effect("mutes the placeholder, dims a disabled trigger and sizes it", () =>
    Effect.gen(function* () {
      const empty = yield* region({ open: false, region: null });
      const chosen = yield* region({ open: false, region: "fra1" });
      const value = (all: typeof empty) => withAttribute(all, "data-select-value");

      expect(value(empty).text).toBe("Pick a region");
      expect(properties(value(chosen))).not.toContain("color");
      expect(properties(value(empty))).toContain("color");

      const plain = yield* trigger({});
      const disabled = yield* trigger({ disabled: true });
      const large = yield* trigger({}, { size: "lg" });
      const invalid = yield* trigger({}, { invalid: true });

      expect(valueOf(disabled, "opacity")).toBe(".5");
      expect(properties(plain)).not.toContain("opacity");
      expect(large.classes.length).toBeGreaterThan(plain.classes.length);
      expect(invalid.classes).not.toEqual(plain.classes);
    }),
  );

  it.effect("starts the list at the look it enters from, without the scale over its trigger", () =>
    Effect.gen(function* () {
      const list = withAttribute(yield* region({ open: true, region: "fra1" }), "role", "listbox");

      expect(valueOf(list, "opacity")).toBe("0");
      // Laid over its trigger, it has no side to grow from.
      expect(list.attributes.get("data-side")).toBe("none");
      expect(valueOf(list, "scale")).toBe("none");
    }),
  );
});
