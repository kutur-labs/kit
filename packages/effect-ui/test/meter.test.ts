// Meter on the server, with no browser: the bar `MeterContent` draws, with the width
// effect/ui/kit writes, as the HTML an app's first paint has.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Meter, MeterContent, type BarOptions } from "../src/components/meter.ts";
import { drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, type Rendered } from "./html.ts";

const storage = (
  options: BarOptions & { readonly label?: string; readonly value?: boolean } = {
    label: "Storage",
  },
) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Meter(h, {
        props: { value: 4, max: 10, valueText: "4 of 10 GB" },
        view: (meter) => MeterContent(h, meter, options).attr("aria-label", "Storage used"),
      }),
    ),
    (all) => {
      const root = withAttribute(all, "role", "meter");

      // effect/ui/kit ends the root with a span of its own, hidden inline, for NVDA to read
      // the label.
      const inside = all.filter(
        (element) =>
          element.ancestors[0] === root && !(element.tag === "span" && element.text === "x"),
      );

      const track = inside.find(({ tag }) => tag === "div");
      const indicator = all.find((element) => element.ancestors[0] === track);

      if (track === undefined || indicator === undefined)
        throw new Error("The meter has no track.");

      return { root, inside, track, indicator };
    },
  );

const texts = (inside: ReadonlyArray<Rendered>) => inside.map(({ tag, text }) => [tag, text]);

describe("Meter", () => {
  it.effect("draws the label and the value on a line over the track, and fills it", () =>
    Effect.gen(function* () {
      const { root, inside, track, indicator } = yield* storage();

      expect(texts(inside)).toEqual([
        ["span", "Storage"],
        ["span", "4 of 10 GB"],
        ["div", ""],
      ]);
      expect(root.attributes.get("aria-valuenow")).toBe("4");
      expect(valueOf(root, "display")).toBe("grid");
      // The track spans both columns and clips the fill to its round ends.
      expect(valueOf(track, "grid-column-end")).toBe("-1");
      expect(valueOf(track, "overflow")).toBe("hidden");
      // effect/ui/kit writes the fill's width, which no look of it sets.
      expect(indicator.attributes.get("style")).toContain("width:40%");
      expect(properties(indicator)).not.toContain("inline-size");
      expect(properties(indicator)).toContain("background-color");
    }),
  );

  it.effect("leaves out the label and the value it is not given", () =>
    Effect.gen(function* () {
      expect(texts((yield* storage({})).inside)).toEqual([
        ["span", "4 of 10 GB"],
        ["div", ""],
      ]);
      expect(texts((yield* storage({ label: "Storage", value: false })).inside)).toEqual([
        ["span", "Storage"],
        ["div", ""],
      ]);
    }),
  );

  it.effect("fills in the accent unless it is given a tone, and takes a size", () =>
    Effect.gen(function* () {
      const classesOf = (options: BarOptions) =>
        Effect.map(storage({ label: "Storage", ...options }), ({ root }) => root.classes.join(" "));

      const plain = yield* classesOf({});
      const accent = yield* classesOf({ tone: "accent" });
      const danger = yield* classesOf({ tone: "danger" });
      const large = yield* classesOf({ size: "lg" });

      expect(plain).toBe(accent);
      expect(danger).not.toBe(accent);
      expect(large).not.toBe(plain);
      expect(plain.split(" ").every((own) => large.includes(own))).toBe(true);
    }),
  );
});
