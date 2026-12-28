// The homepage at the widths where its layout changes. The audit's variations are 1280 and 320
// pixels wide, and its package list becomes two columns at 640, where they are narrowest.
import { expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

import { useDocs } from "./docs.ts";

const { open } = useDocs();

it.effect("fits the homepage on both sides of each breakpoint", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/");

    const fits = Audit.run({ rules: ["Reflow", "Clipped"] }).pipe(
      Effect.map((findings) => {
        expect(findings, `at ${page.viewportSize()?.width} pixels`).toEqual([]);
      }),
    );

    yield* Audit.breakpoints().pipe(
      Effect.flatMap((widths) =>
        Audit.checkWidths([640, ...widths.filter((width) => width !== 640)], fits),
      ),
      Effect.provide(host),
    );
  }),
);
