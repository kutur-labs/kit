// Runs in Chromium: Combobox and Autocomplete as a user drives them, and what only layout shows:
// the field keeps its size and its text its room as the clear button comes and goes, its icons
// sit in its caps, its ring shows while focus is inside it, and the list's items lie under it.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City } from "../app/city.ts";
import { Tags } from "../app/tags.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  media,
  ringOf,
  heightOf,
  sized,
} from "./page.ts";

type CityProps = typeof City.props.Type;

const input = page.getByRole("combobox");

// What a text field holds, as the page reads it.
const valueOf = (element: Element) => (element instanceof HTMLInputElement ? element.value : "");

const options = (root: Element) =>
  Array.from(root.querySelectorAll("[role=option]"), (option) => option.textContent);

const highlighted = (root: Element) =>
  Array.from(
    root.querySelectorAll("[role=option][data-highlighted]"),
    (option) => option.textContent,
  );

const chips = (root: Element) =>
  Array.from(root.querySelectorAll("[data-combobox-chip]"), (chip) => chip.textContent);

const button = (root: Element, name: string) => {
  const found = root.querySelector<HTMLElement>(`button[aria-label="${name}"]`);

  if (found === null) throw new Error(`The page draws no "${name}".`);

  return found;
};

const frameOf = (root: Element) => {
  const found = root.querySelector<HTMLElement>("[data-combobox-group]");

  if (found === null) throw new Error("The page draws no input group.");

  return found;
};

const city = (props: Partial<CityProps> = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(City, { open: false, values: [], text: "", ...props }, root);

    return root;
  });

const tags = (props: Partial<typeof Tags.props.Type> = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Tags, { open: false, text: "", ...props }, root);

    return root;
  });

const isFocused = (element: Element) => document.activeElement === element;

const box = (element: Element | null | undefined) =>
  JSON.stringify(element?.getBoundingClientRect());

describe("Combobox", () => {
  it.live(
    "lists every city under its region on a press, and only the matches once text is typed",
    () =>
      Effect.gen(function* () {
        const root = yield* city();

        yield* Effect.promise(() => input.click());
        yield* eventually(() => input.element().getAttribute("aria-expanded"), "true");

        expect(
          Array.from(root.querySelectorAll("[role=listbox] [role=group]"), (group) => [
            document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent,
            Array.from(group.querySelectorAll("[role=option]"), (option) => option.textContent),
          ]),
        ).toEqual([
          ["North", ["Gdańsk", "Szczecin"]],
          ["Centre", ["Poznań", "Warszawa"]],
          ["South", ["Kraków", "Wrocław"]],
        ]);

        yield* Effect.promise(() => userEvent.keyboard("w"));
        yield* eventually(() => options(root), ["Warszawa", "Kraków", "Wrocław"]);
        yield* Effect.promise(() => userEvent.keyboard("zzz"));
        yield* eventually(() => options(root), []);
        yield* Effect.promise(() =>
          expect.element(page.getByText("No city matches.")).toBeVisible(),
        );
      }),
  );

  it.live("picks the highlighted match with Enter, shows it in the input and keeps focus", () =>
    Effect.gen(function* () {
      const root = yield* city();

      yield* Effect.promise(() => input.click());
      yield* Effect.promise(() => userEvent.keyboard("kra"));
      yield* eventually(() => options(root), ["Kraków"]);
      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* eventually(() => highlighted(root), ["Kraków"]);
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));

      yield* eventually(() => input.element().getAttribute("aria-expanded"), "false");
      expect(input.element()).toHaveValue("Kraków");
      expect(isFocused(input.element())).toBe(true);
    }),
  );

  it.live(
    "opens from its trigger with the selection ticked, and clears it with the other button",
    () =>
      Effect.gen(function* () {
        const root = yield* city({ values: ["poznan"], text: "Poznań" });

        const ticked = () =>
          Array.from(root.querySelectorAll('[role=option][aria-selected="true"]'), (option) => [
            option.textContent,
            option.querySelector("svg") !== null,
          ]);

        yield* Effect.promise(() => page.elementLocator(button(root, "Show the cities")).click());
        yield* eventually(() => ticked(), [["Poznań", true]]);
        // Every city: the text of a selection filters nothing.
        expect(options(root)).toHaveLength(6);
        yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
        yield* eventually(() => input.element().getAttribute("aria-expanded"), "false");

        yield* Effect.promise(() => page.elementLocator(button(root, "Clear the city")).click());
        yield* eventually(() => valueOf(input.element()), "");
      }),
  );

  it.live(
    "keeps the field, its text's room and the trigger still as the clear button comes and goes",
    () =>
      Effect.gen(function* () {
        const root = yield* city();
        const clear = button(root, "Clear the city");

        const layout = () => ({
          field: box(frameOf(root)),
          input: box(input.element()),
          trigger: box(button(root, "Show the cities")),
          clear: box(clear),
        });

        const empty = layout();

        // Hidden, the button keeps its place and takes no press.
        expect(getComputedStyle(clear).visibility).toBe("hidden");
        yield* Effect.promise(() => input.click());
        yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}{Enter}"));
        yield* eventually(() => getComputedStyle(clear).visibility, "visible");
        yield* eventually(() => input.element().getAttribute("aria-expanded"), "false");
        expect(layout()).toEqual(empty);
      }),
  );

  it.live(
    "lays the field out from its size: its text at the cap, its buttons filling the end",
    () =>
      Effect.gen(function* () {
        const root = yield* city({ values: ["poznan"], text: "Poznań" });
        const field = frameOf(root).getBoundingClientRect();
        const height = heightOf("md");
        const cap = (height - 18) / 2;
        const trigger = button(root, "Show the cities").getBoundingClientRect();

        const chevron = button(root, "Show the cities")
          .querySelector("svg")
          ?.getBoundingClientRect();

        const label = root.querySelector("main > div")?.getBoundingClientRect();

        expect(field.height).toBe(height);
        expect([trigger.width, trigger.height, trigger.right]).toEqual([
          height,
          height,
          field.right,
        ]);
        // The chevron is in the end cap, concentric with the corner.
        expect(field.right - (chevron?.right ?? 0)).toBe(cap);
        expect((chevron?.top ?? 0) - field.top).toBe(cap);
        // The text starts at the start cap, under the label's text.
        expect(Number.parseFloat(getComputedStyle(frameOf(root)).paddingLeft)).toBe(cap);
        expect(label?.left).toBe(field.left);
        expect(getComputedStyle(root.querySelector("main > div") ?? root).paddingLeft).toBe(
          `${cap}px`,
        );
        expect(getComputedStyle(frameOf(root)).borderTopWidth).toBe("0px");

        if (!media.forcedColors) {
          expect(getComputedStyle(frameOf(root)).backgroundColor).toBe(colorOf("field"));
          expect(getComputedStyle(input.element()).backgroundColor).toBe("rgba(0, 0, 0, 0)");
          expect(getComputedStyle(input.element(), "::placeholder").color).toBe(colorOf("fgMuted"));
        }
      }),
  );

  it.live("shows the ring on the field while its input has focus, and moves nothing", () =>
    Effect.gen(function* () {
      const root = yield* city({ invalid: true });
      const resting = box(frameOf(root));

      expect(ringOf(frameOf(root), "danger")).toBeUndefined();
      yield* focusByKeyboard(input.element());
      // Forced colors have no danger color: the ring is the system's there.
      expect(ringOf(frameOf(root), media.forcedColors ? "ring" : "danger")).toBe("outside");
      expect(box(frameOf(root))).toBe(resting);

      if (!media.forcedColors) {
        expect(getComputedStyle(frameOf(root)).boxShadow).toContain(
          `${colorOf("danger")} 0px 0px 0px 1px`,
        );
      }
    }),
  );

  it.live(
    "hangs the list out of both sides of the field, so an item's text lies under the input's",
    () =>
      Effect.gen(function* () {
        const root = yield* city();

        yield* Effect.promise(() => input.click());
        yield* eventually(() => {
          const listbox = root.querySelector("[role=listbox]")?.parentElement;

          return listbox === null || listbox === undefined
            ? "absent"
            : getComputedStyle(listbox).opacity;
        }, "1");

        const field = frameOf(root).getBoundingClientRect();
        const popup = root.querySelector("[role=listbox]")?.parentElement?.getBoundingClientRect();
        const item = root.querySelector("[role=option] span")?.getBoundingClientRect();
        const text = input.element().getBoundingClientRect();

        expect([popup?.left, popup?.right]).toEqual([field.left - 4, field.right + 4]);
        expect(item?.left).toBe(text.left);
      }),
  );

  it.live("adds each value picked as a chip, stays open, and keeps focus in the input", () =>
    Effect.gen(function* () {
      const root = yield* city({ multiple: true, values: ["poznan"] });

      expect(chips(root)).toEqual(["Poznań"]);
      yield* Effect.promise(() => input.click());
      yield* Effect.promise(() => page.getByRole("option", { name: "Gdańsk" }).click());
      yield* eventually(() => chips(root), ["Poznań", "Gdańsk"]);
      expect(input.element().getAttribute("aria-expanded")).toBe("true");
      expect(isFocused(input.element())).toBe(true);

      // A second press on a selected option takes its chip away.
      yield* Effect.promise(() => page.getByRole("option", { name: "Poznań" }).click());
      yield* eventually(() => chips(root), ["Gdańsk"]);
    }),
  );

  it.live(
    "removes a chip with its cross and the last one with Backspace, and takes no disabled value",
    () =>
      Effect.gen(function* () {
        const root = yield* city({ multiple: true, values: ["gdansk", "krakow"] });

        yield* Effect.promise(() => input.click());

        const wroclaw = page.getByRole("option", { name: "Wrocław" }).element();

        expect(wroclaw.getAttribute("aria-disabled")).toBe("true");
        // The look takes the pointer from a disabled option, so the click is sent to it.
        wroclaw.dispatchEvent(new MouseEvent("click", { bubbles: true }));

        yield* Effect.promise(() => page.elementLocator(button(root, "Remove Gdańsk")).click());
        yield* eventually(() => chips(root), ["Kraków"]);
        yield* eventually(() => isFocused(input.element()), true);
        yield* Effect.promise(() => userEvent.keyboard("{Backspace}"));
        yield* eventually(() => chips(root), []);
        expect(isFocused(input.element())).toBe(true);
      }),
  );

  it.live(
    "holds its chips 4px off the field's edge, concentric, and grows a line as they wrap",
    () =>
      Effect.gen(function* () {
        const root = yield* city({ multiple: true, values: ["gdansk"] });
        const field = frameOf(root).getBoundingClientRect();
        const chip = root.querySelector("[data-combobox-chip]")?.getBoundingClientRect();
        const height = heightOf("md");

        expect([(chip?.left ?? 0) - field.left, (chip?.top ?? 0) - field.top]).toEqual([4, 4]);
        expect(chip?.height).toBe(height - 8);
        const first = root.querySelector("[data-combobox-chip]");

        if (!first) throw new Error("Missing chip");
        expect(parseFloat(getComputedStyle(first).borderTopLeftRadius)).toBeCloseTo(
          Math.max(0, parseFloat(getComputedStyle(frameOf(root)).borderTopLeftRadius) - 4),
        );
        // As tall as any field while the input fits beside the chip, which a narrow page has no
        // room for.
        const beside = input.element().getBoundingClientRect().top === chip?.top;

        expect(field.height === height).toBe(beside);

        const many = yield* city({
          multiple: true,
          values: ["gdansk", "szczecin", "poznan", "warszawa", "krakow"],
        });

        expect(frameOf(many).getBoundingClientRect().height).toBeGreaterThan(height);
      }),
  );

  it.live("shows the ring inside a chip the arrow keys move focus to", () =>
    Effect.gen(function* () {
      const root = yield* city({ multiple: true, values: ["gdansk", "krakow"] });

      yield* Effect.promise(() => input.click());
      yield* Effect.promise(() => userEvent.keyboard("{Escape}{ArrowLeft}"));

      const last = root.querySelectorAll("[data-combobox-chip]")[1];

      yield* eventually(() => last !== undefined && isFocused(last), true);
      expect(ringOf(last ?? root)).toBe("inside");
      // At rest a chip's edge is its hairline, which forced colors draw as an outline.
      const first = root.querySelector("[data-combobox-chip]") ?? root;

      expect(getComputedStyle(first).outlineStyle).toBe(media.forcedColors ? "solid" : "none");
    }),
  );

  it.live("opens no list while disabled, and dims the field", () =>
    Effect.gen(function* () {
      const root = yield* city({ disabled: true, values: ["poznan"], text: "Poznań" });

      expect(input.element()).toBeDisabled();
      expect(getComputedStyle(frameOf(root)).opacity).toBe("0.5");
      yield* Effect.promise(() => input.click({ force: true }));
      yield* Effect.promise(() =>
        page.elementLocator(button(root, "Show the cities")).click({ force: true }),
      );
      expect(input.element().getAttribute("aria-expanded")).toBe("false");
    }),
  );
});

describe("Autocomplete", () => {
  it.live("suggests the tags that match once text is typed, and counts them", () =>
    Effect.gen(function* () {
      const root = yield* tags();

      yield* Effect.promise(() => input.click());
      yield* Effect.promise(() => userEvent.keyboard("pr"));
      yield* eventually(() => options(root), ["prose", "prize", "print"]);
      expect(input.element().getAttribute("aria-expanded")).toBe("true");
      expect(root.querySelector("[role=listbox] ~ [role=status]")?.textContent).toBe("3 of 6 tags");

      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* eventually(() => input.element().getAttribute("aria-expanded"), "false");
      expect(input.element()).toHaveValue("pr");
    }),
  );

  it.live(
    "fills in the suggestion picked with the arrow keys and Enter, and none that is disabled",
    () =>
      Effect.gen(function* () {
        const root = yield* tags();

        yield* Effect.promise(() => input.click());
        yield* Effect.promise(() => userEvent.keyboard("pri"));
        yield* eventually(() => options(root), ["prize", "print"]);
        yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
        yield* eventually(() => highlighted(root), ["prize"]);
        yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
        yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
        yield* eventually(() => highlighted(root), ["print"]);
        expect(input.element()).toHaveValue("pri");
        yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
        yield* eventually(() => valueOf(input.element()), "print");
        expect(isFocused(input.element())).toBe(true);
      }),
  );

  it.live("says when no tag matches, and empties the input with the clear button", () =>
    Effect.gen(function* () {
      const root = yield* tags();

      yield* Effect.promise(() => input.click());
      yield* Effect.promise(() => userEvent.keyboard("zebra"));
      yield* eventually(() => options(root), []);
      yield* Effect.promise(() =>
        expect.element(page.getByText("No tag matches. Yours will be new.")).toBeVisible(),
      );

      yield* Effect.promise(() => page.elementLocator(button(root, "Clear the tag")).click());
      yield* eventually(() => valueOf(input.element()), "");
      yield* eventually(() => getComputedStyle(button(root, "Clear the tag")).visibility, "hidden");
    }),
  );

  it.live("opens the whole list from the trigger, and turns its chevron over", () =>
    Effect.gen(function* () {
      const root = yield* tags();
      const trigger = button(root, "Show the tags");
      const icon = trigger.querySelector("span") ?? trigger;

      expect(getComputedStyle(icon).rotate).toBe("none");
      yield* Effect.promise(() => page.elementLocator(trigger).click());
      yield* eventually(() => options(root).length, 6);
      yield* eventually(() => getComputedStyle(icon).rotate, "180deg");

      yield* Effect.promise(() => page.getByRole("option", { name: "draft" }).click());
      yield* eventually(() => valueOf(input.element()), "draft");
    }),
  );

  it.live("puts the icon in the start cap, and the text a gap behind it", () =>
    Effect.gen(function* () {
      const root = yield* tags();
      const field = frameOf(root).getBoundingClientRect();
      const icon = frameOf(root).querySelector("span > svg")?.getBoundingClientRect();
      const text = input.element().getBoundingClientRect();
      const cap = (heightOf("md") - sized.md.line) / 2;

      expect((icon?.left ?? 0) - field.left).toBe(cap);
      expect((icon?.top ?? 0) - field.top).toBe(cap);
      expect(text.left - (icon?.right ?? 0)).toBe(6);
    }),
  );

  it.live("opens no list while disabled", () =>
    Effect.gen(function* () {
      const root = yield* tags({ disabled: true, text: "poem" });

      expect(input.element()).toBeDisabled();
      expect(button(root, "Show the tags")).toBeDisabled();
      yield* Effect.promise(() =>
        page.elementLocator(button(root, "Show the tags")).click({ force: true }),
      );
      expect(input.element().getAttribute("aria-expanded")).toBe("false");
    }),
  );
});
