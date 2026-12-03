// DatePicker on the server, with no browser: the input with the trigger in its end cap, and the
// calendar in the popup, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { capButtonStyles, inputStyles } from "../src/components/input.ts";
import { calendar, popup } from "../src/design/looks.ts";
import { Trip } from "./app/trip.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

const page = (open: boolean) =>
  Effect.map(HtmlServer.renderToHtml(Trip, { back: null, due: "2026-11-20", open }), ({ html }) => {
    const all = elements(html);

    return {
      all,
      input: withAttribute(all, "id", "due"),
      trigger: withAttribute(all, "aria-label", "Choose the due date"),
      dialog: withAttribute(all, "role", "dialog"),
    };
  });

// Whether an element has every class of `attributes`, as `stylex.attrs` returns them.
const has = (element: Rendered | undefined, attributes: Readonly<{ class?: string }>) =>
  tokens(attributes).every((token) => element?.classes.includes(token) === true);

describe("DatePicker", () => {
  it.effect("puts the trigger in the input's box, and the calendar in the popup", () =>
    Effect.gen(function* () {
      const { all, input, trigger, dialog } = yield* page(false);
      const box = input.ancestors.find((element) => element.classes.length > 0);
      const positioner = dialog.ancestors[0];

      expect(has(input, stylex.attrs(inputStyles({ trailing: true })))).toBe(true);
      expect(input.attributes.get("value")).toBe("20/11/2026");
      // The trigger lies in an adornment of the input's box.
      expect(trigger.ancestors[1]).toBe(box);
      expect(trigger.attributes.get("aria-expanded")).toBe("false");
      expect(positioner?.attributes.get("popover")).toBe("manual");
      expect(dialog.attributes.get("aria-label")).toBe("Due date");

      const grid = withAttribute(all, "role", "grid");

      expect(grid.ancestors).toContain(dialog);
      expect(has(grid.ancestors[1], stylex.attrs(calendar.root))).toBe(true);

      for (const element of [box, trigger, positioner, dialog]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect(
    "keeps the trigger's color and the popup's look while it shows, and leaves faster",
    () =>
      Effect.gen(function* () {
        const closed = yield* page(false);
        const open = yield* page(true);

        expect(open.trigger.attributes.get("aria-expanded")).toBe("true");
        expect(has(open.trigger, stylex.attrs(capButtonStyles({ active: true })))).toBe(true);
        expect(has(closed.trigger, stylex.attrs(capButtonStyles({ active: true })))).toBe(false);
        expect(has(closed.dialog, stylex.attrs(popup.gone))).toBe(true);
        expect(has(open.dialog, stylex.attrs(popup.gone))).toBe(false);
        expect(has(open.dialog, stylex.attrs(popup.appears))).toBe(true);
      }),
  );
});
