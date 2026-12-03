// Toggle and ToggleGroup on the server, with no browser: a button that keeps a pressed look, and
// segments in a well.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, pressed, segments, sizes } from "../src/design/looks.ts";
import { Preferences } from "./app/preferences.ts";
import { elements, has, withAttribute, type Rendered } from "./html.ts";

type Props = typeof Preferences.props.Type;

const page = (props: Props = {}) =>
  Effect.map(HtmlServer.renderToHtml(Preferences, props), ({ html }) => elements(html));

const within = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors.includes(parent));

const bold = (all: ReadonlyArray<Rendered>) => withAttribute(all, "aria-pressed");

const segment = (all: ReadonlyArray<Rendered>, label: string) => {
  const found = within(all, withAttribute(all, "aria-label", "Alignment")).find(
    ({ tag, text }) => tag === "button" && text === label,
  );

  if (found === undefined) throw new Error(`No segment reads ${label}.`);

  return found;
};

describe("Toggle", () => {
  it.effect("draws an outlined button with its pressed look while pressed", () =>
    Effect.gen(function* () {
      const all = yield* page();

      expect(bold(all).text).toBe("Bold");
      expect(bold(all).attributes.get("aria-pressed")).toBe("true");
      expect(has(bold(all), pressed.outline)).toBe(true);
      expect(has(bold(all), control.disabled)).toBe(false);
      expect(has(bold(yield* page({ disabled: true })), control.disabled)).toBe(true);
    }),
  );

  it.effect("draws the button without the pressed look while it is not pressed", () =>
    Effect.gen(function* () {
      const all = yield* page({ bold: false });

      expect(bold(all).attributes.get("aria-pressed")).toBe("false");
      expect(has(bold(all), pressed.outline)).toBe(false);
      // Still the outlined button it is while pressed.
      expect(has(bold(all), control.base)).toBe(true);
    }),
  );
});

describe("ToggleGroup", () => {
  it.effect("draws a well, the pressed segment raised and the others quiet", () =>
    Effect.gen(function* () {
      const all = yield* page();
      const well = withAttribute(all, "aria-label", "Alignment");

      expect(has(well, segments.well)).toBe(true);
      expect(has(segment(all, "Left"), pressed.segment)).toBe(true);
      expect(has(segment(all, "Left"), segments.off)).toBe(false);
      expect(has(segment(all, "Centre"), segments.off)).toBe(true);
      expect(has(segment(all, "Centre"), segments.item)).toBe(true);
    }),
  );

  it.effect("takes a size on the well, and dims every segment of a disabled group", () =>
    Effect.gen(function* () {
      const small = yield* page({ size: "sm" });
      const disabled = yield* page({ disabled: true });

      expect(has(withAttribute(small, "aria-label", "Alignment"), sizes.sm)).toBe(true);

      for (const label of ["Left", "Centre", "Right"]) {
        expect(has(segment(disabled, label), control.disabled), label).toBe(true);
      }
    }),
  );
});
