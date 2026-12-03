// Meter on the server, with no browser: the bars `MeterContent` draws, with the width
// effect/ui/kit writes, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { bar, sizes, tones } from "../src/design/looks.ts";
import { Usage } from "./app/usage.ts";
import { elements, tokens, type Rendered } from "./html.ts";

type Props = typeof Usage.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Usage, props), ({ html }) => elements(html));

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

// A bar's root by its role and the label inside it, and the elements it draws.
const barOf = (all: ReadonlyArray<Rendered>, role: string, label: string) => {
  const root = all.find(
    (element) =>
      element.attributes.get("role") === role &&
      all.some((inner) => inner.ancestors.includes(element) && inner.text === label),
  );

  if (root === undefined) throw new Error(`No ${role} is labelled "${label}".`);

  const inside = all.filter((element) => element.ancestors[0] === root);
  const [name, value, track] = inside;
  const indicator = all.find((element) => element.ancestors[0] === track);

  return { root, name, value, track, indicator, inside };
};

describe("Meter", () => {
  it.effect("draws the label, the value and the track, each in a look, and fills it", () =>
    Effect.gen(function* () {
      const all = yield* page({ used: 4, uploaded: 25 });
      const storage = barOf(all, "meter", "Storage");

      for (const element of [storage.root, storage.name, storage.value, storage.track]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }

      expect(has(storage.indicator, bar.indicator)).toBe(true);
      expect(storage.value?.text).toBe("4 of 10 GB");
      expect(storage.indicator?.attributes.get("style")).toContain("width:40%");
      expect(storage.root.attributes.get("aria-valuenow")).toBe("4");
    }),
  );

  it.effect("takes the tone and the size it is given, the accent and the size around it else", () =>
    Effect.gen(function* () {
      const plain = barOf(yield* page({ used: 4, uploaded: 25 }), "meter", "Storage");
      const sized = barOf(yield* page({ used: 4, uploaded: 25, size: "lg" }), "meter", "Storage");
      const battery = barOf(yield* page({ used: 4, uploaded: 25 }), "meter", "Battery");

      expect(has(plain.root, tones.accent)).toBe(true);
      expect(has(plain.root, sizes.lg)).toBe(false);
      expect(has(sized.root, sizes.lg)).toBe(true);
      expect(has(battery.root, tones.danger)).toBe(true);
      expect(battery.value?.text).toBe("15%");
    }),
  );
});
