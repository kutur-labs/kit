import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Audit from "../src/Audit.ts";
import * as Geometry from "../src/Geometry.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";

it("derives style values and numeric expectations from one group", () => {
  const spec = Geometry.group({
    radius: "9px",
    inset: "4px",
    gap: "2px",
    axis: "row",
    corners: "concentric",
    sizing: "uniform",
  });

  expect(spec.audit).toMatchObject({ gap: 2, inset: 4, radius: 9, sizing: "uniform", axis: "row" });
  expect(Sheet.css(Look.make({ borderRadius: spec.innerRadius }))).toContain("max(0px,9px - 4px)");
});

it.effect("covers each pair with fewer cases and identifies the failing combination", () =>
  Effect.gen(function* () {
    const axes = {
      widths: [320, 768, 1024],
      schemes: ["dark", "light"],
      directions: ["rtl", "ltr"],
      textScales: [1, 2],
      pointer: ["fine", "coarse"],
      content: ["default", "long", "empty"],
    } as const;

    const all = Audit.scenarios({ ...axes, coverage: "exhaustive" });
    const pairs = Audit.scenarios({ ...axes, coverage: "pairwise" });
    expect(all).toHaveLength(144);
    expect(pairs.length).toBeLessThan(all.length);
    expect(Audit.scenarios({ ...axes, coverage: "pairwise" })).toEqual(pairs);
    const fields = ["width", "scheme", "direction", "textScale", "pointer", "content"] as const;

    for (const a of fields)
      for (const b of fields) {
        const keys = (rows: readonly Audit.Scenario[]) =>
          new Set(rows.map((row) => JSON.stringify([row[a], row[b]])));

        expect(keys(pairs)).toEqual(keys(all));
      }

    const error = yield* Effect.flip(
      Audit.checkScenarios({
        ...axes,
        coverage: "exhaustive",
        check: (scenario) =>
          scenario.width === 320 && scenario.content === "long" && scenario.textScale === 2
            ? Effect.fail("clipped")
            : Effect.void,
      }),
    );

    expect(error.scenario).toMatchObject({ width: 320, content: "long", textScale: 2 });
    expect(error.cause).toBe("clipped");
  }),
);
