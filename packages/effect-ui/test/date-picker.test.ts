// DatePicker on the server, with no browser: the input with the trigger in its end cap, and the
// calendar in the popup, as the HTML an app's first paint has.
import { describe, expect, it } from "@effect/vitest";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { DateTime, Effect } from "effect";

import {
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from "../src/components/date-picker.ts";
import { field } from "../src/design/looks.css.ts";
import { done, drawn } from "./draw.ts";
import { properties, rules, valueOf, withAttribute, type Rendered } from "./html.ts";

const at = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const trip = (shown: { readonly open: boolean; readonly disabled?: boolean }) =>
  Effect.map(
    drawn((h) =>
      DatePicker(h, {
        props: {
          value: at("2026-11-20"),
          open: shown.open,
          month: at("2026-11-01"),
          today: at("2026-11-08"),
          locale: "en-GB",
          disabled: shown.disabled,
          sideOffset: 6,
        },
        onEmit: {
          Picked: done,
          RequestedOpen: done,
          RequestedClose: done,
          RequestedMonth: done,
        },
        view: (picker) =>
          Style.on(h, "div", field.root).children(
            Style.on(h, "label", field.label).attr("for", "due").children("Due date"),
            DatePickerInput(h, picker, {
              trailing: DatePickerTrigger(h, picker, { label: "Choose the due date" }),
            }).attr("id", "due"),
            DatePickerContent(h, picker, { label: "Due date" }),
          ),
      }),
    ),
    (all) => ({
      all,
      input: withAttribute(all, "id", "due"),
      trigger: withAttribute(all, "aria-label", "Choose the due date"),
      dialog: withAttribute(all, "role", "dialog"),
    }),
  );

// The colors an element is drawn in under the pointer.
const hovered = (element: Rendered) =>
  rules(element)
    .filter(({ when }) => when.includes(":hover"))
    .flatMap(({ declares }) => declares)
    .filter((declaration) => declaration.startsWith("color:"));

describe("DatePicker", () => {
  it.effect("puts the trigger in the input's box, and the calendar in the popup", () =>
    Effect.gen(function* () {
      const { all, input, trigger, dialog } = yield* trip({ open: false });
      // effect/ui/kit holds the input and the hidden one beside it in an element of its own.
      const box = input.ancestors.find(({ classes }) => classes.length > 0);
      const [positioner] = dialog.ancestors;
      const grid = withAttribute(all, "role", "grid");

      expect(input.attributes.get("value")).toBe("20/11/2026");
      expect(input.attributes.get("placeholder")).toBe("dd/mm/yyyy");
      expect(valueOf(input, "font-variant-numeric")).toBe("tabular-nums");
      // The trigger lies in an adornment of the input's box, and the text ends before it.
      expect(trigger.ancestors[1]).toBe(box);
      expect(valueOf(input, "padding-inline-end")).toBeDefined();
      expect(trigger.attributes.get("aria-expanded")).toBe("false");
      expect(positioner?.attributes.get("popover")).toBe("manual");
      expect(dialog.attributes.get("aria-label")).toBe("Due date");
      expect(grid.ancestors).toContain(dialog);
      // A raised surface around the calendar.
      expect(properties(dialog)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow"]),
      );
    }),
  );

  it.effect("keeps the trigger's color while the popup shows, and dims it when disabled", () =>
    Effect.gen(function* () {
      const closed = yield* trip({ open: false });
      const open = yield* trip({ open: true });
      const disabled = yield* trip({ open: false, disabled: true });

      expect(open.trigger.attributes.get("aria-expanded")).toBe("true");
      // Closed, the pointer gives the trigger its color. Open, it has that color at rest.
      expect(hovered(closed.trigger)).toHaveLength(1);
      expect(hovered(open.trigger)).toEqual([]);
      expect(`color:${valueOf(open.trigger, "color")}`).toBe(hovered(closed.trigger)[0]);
      expect(valueOf(closed.trigger, "color")).not.toBe(valueOf(open.trigger, "color"));

      expect(disabled.trigger.attributes.has("disabled")).toBe(true);
      expect(valueOf(disabled.trigger, "opacity")).toBe(".5");
      expect(properties(closed.trigger)).not.toContain("opacity");
    }),
  );

  it.effect("plays the popup's entry as it shows, and leaves it at the look it leaves to", () =>
    Effect.gen(function* () {
      const closed = yield* trip({ open: false });
      const open = yield* trip({ open: true });

      expect(valueOf(closed.dialog, "opacity")).toBe("0");
      expect(valueOf(closed.dialog, "scale")).toBe(".96");
      expect(properties(open.dialog)).not.toContain("opacity");
      expect(properties(open.dialog)).not.toContain("scale");
      expect(valueOf(open.dialog, "animation-name")).toBeDefined();
      expect(valueOf(open.dialog, "animation-name")).toBe(valueOf(closed.dialog, "animation-name"));
    }),
  );
});
