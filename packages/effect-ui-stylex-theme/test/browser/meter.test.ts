// Runs in Chromium: the themed Meter's bar, which @effect/ui-kit sizes to the value's share of
// the track, under its label and value.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { borderFill, colorOf, container, fontOf } from "./page.ts";

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`fills the track from its start by the value's share, in ${dir}`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Usage,
        { orientation: "horizontal", uploaded: 30 },
        yield* container(dir),
      );

      // The label, the value and the track, before an element @effect/ui-kit adds for itself.
      const meter = page.getByRole("meter").element();
      const [label, value, track] = [...meter.children].map((part) => part.getBoundingClientRect());
      const fill = meter.querySelector(":scope > div > div");
      const bar = fill?.getBoundingClientRect();

      // 12 of 50, from the start edge, as tall as the track.
      expect((bar?.width ?? 0) / (track?.width ?? 1)).toBeCloseTo(0.24, 2);
      expect(bar?.height).toBe(track?.height);
      expect(bar?.height).toBeGreaterThan(0);
      expect(dir === "ltr" ? bar?.left : bar?.right).toBe(
        dir === "ltr" ? track?.left : track?.right,
      );
      expect(getComputedStyle(fill ?? meter).backgroundColor).toBe(colorOf("accent"));
      expect(getComputedStyle(fill?.parentElement ?? meter).backgroundColor).toBe(borderFill());

      // The label and the value share a line over the track, the value at the track's end.
      expect(label?.bottom).toBeLessThanOrEqual(track?.top ?? 0);
      expect(value?.bottom).toBe(label?.bottom);
      expect(dir === "ltr" ? value?.right : value?.left).toBe(
        dir === "ltr" ? track?.right : track?.left,
      );
      expect(dir === "ltr" ? label?.left : label?.right).toBe(
        dir === "ltr" ? track?.left : track?.right,
      );

      // Both in a field label's font, and the value's digits one width each.
      const [name = meter, amount = meter] = meter.children;

      expect([name, amount].map(fontOf)).toEqual(["13px/18px 500", "13px/18px 500"]);
      expect(getComputedStyle(amount).fontVariantNumeric).toBe("tabular-nums");
    }),
  );
}
