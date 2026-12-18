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

it.effect(
  "reduces a failure without trading it for another bug, then replays it in a fresh scope",
  () =>
    Effect.gen(function* () {
      const axes = {
        widths: [768, 320],
        schemes: ["light", "dark"],
        directions: ["ltr", "rtl"],
        textScales: [1, 2],
        content: ["short", "long"],
      } as const;

      const visited: Audit.Scenario[] = [];
      const closed: Audit.Scenario[] = [];

      const check = (scenario: Audit.Scenario) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            visited.push(scenario);

            return scenario;
          }),
          (value) =>
            Effect.sync(() => {
              closed.push(value);
            }),
        ).pipe(
          Effect.andThen(() =>
            scenario.content === "long" && scenario.textScale === 2
              ? Effect.fail(scenario.width === 320 ? "clip" : "wrap")
              : Effect.void,
          ),
        );

      const report = yield* Audit.exploreScenarios({
        ...axes,
        coverage: "exhaustive",
        check,
        signature: (issue) => issue,
      });

      expect(report.cases).toHaveLength(32);
      expect(report.cases.filter((row) => row.status === "failed")).toHaveLength(8);
      expect(report.failures).toHaveLength(2);
      const clip = report.failures.find((row) => row.signature === "clip");

      if (!clip) throw new Error("Missing reduced clip case");
      expect(clip.scenario).toMatchObject({
        width: 320,
        scheme: "light",
        direction: "ltr",
        textScale: 2,
        content: "long",
      });
      const replay = yield* Effect.flip(Audit.replayScenario(clip.scenario, check));
      expect(replay.cause).toBe("clip");
      expect(closed).toEqual(visited);
    }),
);

it.effect("reduces a pairwise failure, retaining the dimension that changes its cause", () =>
  Effect.gen(function* () {
    const report = yield* Audit.exploreScenarios({
      widths: [768, 320],
      schemes: ["light", "dark"],
      directions: ["ltr", "rtl"],
      textScales: [1, 2],
      content: ["short", "long"],
      coverage: "pairwise",
      check: ({ scheme, content }) =>
        content === "long" ? Effect.fail(scheme === "dark" ? "invisible" : "wrap") : Effect.void,
      signature: (cause) => cause,
    });

    const dark = report.failures.find((entry) => entry.signature === "invisible");
    expect(dark?.original).toMatchObject({ direction: "rtl", textScale: 2 });
    expect(dark?.scenario).toMatchObject({
      scheme: "dark",
      content: "long",
      direction: "ltr",
      textScale: 1,
    });
    expect(dark?.reproduced).toBe(true);
  }),
);
