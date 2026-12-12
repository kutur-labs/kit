// Progress on the server, with no browser: a bar filled to a known value, and one that sweeps
// while its value is unknown.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Progress, ProgressContent } from "../src/components/progress.ts";
import { drawn, type Message } from "./draw.ts";
import { properties, rules, valueOf, withAttribute } from "./html.ts";

const upload = (value: number | null) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Progress(h, {
        props: { value },
        view: (progress) => ProgressContent(h, progress, { label: "Uploading poems.zip" }),
      }),
    ),
    (all) => {
      const root = withAttribute(all, "role", "progressbar");

      // effect/ui/kit ends the root with a span of its own, hidden inline, for NVDA to read
      // the label.
      const inside = all.filter(
        (element) =>
          element.ancestors[0] === root && !(element.tag === "span" && element.text === "x"),
      );

      const track = inside.find(({ tag }) => tag === "div");
      const indicator = all.find((element) => element.ancestors[0] === track);

      if (track === undefined || indicator === undefined) throw new Error("The bar has no track.");

      return { root, inside, track, indicator };
    },
  );

describe("Progress", () => {
  it.effect("draws the label and the percentage over the track, filled to a known value", () =>
    Effect.gen(function* () {
      const { root, inside, indicator } = yield* upload(25);

      expect(inside.map(({ text }) => text)).toEqual(["Uploading poems.zip", "25%", ""]);
      expect(root.attributes.get("aria-valuenow")).toBe("25");
      expect(indicator.attributes.get("style")).toContain("width:25%");
      expect(properties(indicator)).not.toContain("inline-size");
      expect(properties(indicator)).not.toContain("animation-name");
    }),
  );

  it.effect("sweeps a segment across the track while the value is unknown", () =>
    Effect.gen(function* () {
      const { root, indicator } = yield* upload(null);

      const reduced = rules(indicator)
        .filter(({ when }) => when.includes("prefers-reduced-motion"))
        .flatMap(({ declares }) => declares);

      expect(root.attributes.has("aria-valuenow")).toBe(false);
      expect(root.attributes.has("data-indeterminate")).toBe(true);
      // effect/ui/kit writes no width then: the look's is the segment's.
      expect(indicator.attributes.has("style")).toBe(false);
      expect(valueOf(indicator, "inline-size")).toBe("40%");
      expect(valueOf(indicator, "animation-iteration-count")).toBe("infinite");
      // Under reduced motion it fills the track: a segment standing still reads as a value.
      expect(reduced).toContain("inline-size:100%");
    }),
  );

  it.effect("draws the bar's root, label, value and track as a Meter's", () =>
    Effect.gen(function* () {
      const { root, inside, track } = yield* upload(25);

      expect(valueOf(root, "display")).toBe("grid");
      expect(valueOf(inside[1] ?? root, "font-variant-numeric")).toBe("tabular-nums");
      expect(valueOf(track, "overflow")).toBe("hidden");
    }),
  );
});
