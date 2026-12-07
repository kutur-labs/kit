// Runs in Chromium, once per variation: the rules of test/browser/rules.test.ts, on the choice
// controls at each size and density. A mark's box is the line of its label and lies in the cap
// of a row a control tall. A toggle, a well of segments and a slider's control are as tall as a
// button beside them, a segment lies a concentric 4px inside its well, and a slider's thumb is
// the line and lies in the cap at its least value.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";

import { ChoiceMeasures } from "../app/choice-measures.ts";
import { densityNames, sizes } from "../app/measures.ts";
import { container, heightOf, media, sized } from "./page.ts";

const cases = densityNames.flatMap((density) =>
  sizes.map((size) => ({ size, density, name: `${size} ${density}` })),
);

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(ChoiceMeasures, {}, root);

  const box = (name: string, part: string) => {
    const found = root.querySelector<HTMLElement>(`[data-case="${name}"] [data-part="${part}"]`);

    if (found === null) throw new Error(`The page draws no ${part} for ${name}.`);

    return found.getBoundingClientRect();
  };

  // What the rules give a case, from the density of the theme it is drawn in: a control's height
  // and the cap that leaves around its line.
  const given = (name: string, size: (typeof sizes)[number]) => {
    const height = heightOf(size, root.querySelector(`[data-case="${name}"]`) ?? root);

    return { height, cap: (height - sized[size].line) / 2 };
  };

  return Object.assign(box, { given });
});

describe.each(cases)("at $name", ({ size, name }) => {
  const { line } = sized[size];

  it.live("a mark is the line square, in the cap of a row as tall as a control", () =>
    Effect.gen(function* () {
      const box = yield* mounted;
      const { height, cap } = box.given(name, size);
      const row = box(name, "checkbox-row");
      const mark = box(name, "checkbox");

      expect(row.height).toBe(height);
      expect([mark.width, mark.height]).toEqual([line, line]);
      expect([mark.left - row.left, mark.top - row.top]).toEqual([cap, cap]);
      expect(box(name, "switch").height).toBe(line);
    }),
  );

  it.live("a toggle, a well and a slider's control are as tall as a button", () =>
    Effect.gen(function* () {
      const box = yield* mounted;
      const { height } = box.given(name, size);
      const button = box(name, "button").height;
      const slider = box(name, "slider");
      const control = slider.height;

      expect(button).toBe(height);
      expect(box(name, "toggle").height).toBe(height);
      expect(box(name, "well").height).toBe(height);
      expect(control).toBe(height);
    }),
  );

  it.live("a segment lies 4px inside its well, and fills it under a finger", () =>
    Effect.gen(function* () {
      const box = yield* mounted;
      const { height } = box.given(name, size);
      const well = box(name, "well");
      const segment = box(name, "segment");

      // Under a finger the segments fill the well, each a 44px target.
      const inset = media.coarse ? 0 : 4;

      expect([segment.left - well.left, segment.top - well.top, segment.height]).toEqual([
        inset,
        inset,
        height - 2 * inset,
      ]);
    }),
  );
});
