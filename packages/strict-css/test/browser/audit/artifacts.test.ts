import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audited, render } from "./fixture.ts";

layer(audited, { buildPerTest: true })("audit screenshots", (it) => {
  it.effect("captures the viewport and a padded crop of the control at CSS scale", () =>
    Effect.gen(function* () {
      render(`<button id="terms" aria-label="Terms"
        style="position: fixed; left: 36px; top: 24px; box-sizing: border-box; min-width: 0; min-height: 0; width: 16px; height: 16px; padding: 0; border: 0"></button>`);
      const taken = yield* Audit.snapshot("terms", { rules: ["Target"] });
      const saved = (yield* Audit.MemoryArtifacts).get(taken.key);
      expect(saved?.meta.viewport).toEqual({ width: innerWidth, height: innerHeight });
      expect(saved?.meta.findings).toMatchObject([
        {
          index: 0,
          subject: { id: "terms" },
          box: { x: 36, y: 24, width: 16, height: 16 },
        },
      ]);

      const dimensions = (png: Uint8Array | undefined | null) => {
        if (!png) throw new Error("Missing screenshot");
        expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
        const header = new DataView(png.buffer, png.byteOffset, png.byteLength);

        return [header.getUint32(16), header.getUint32(20)];
      };

      expect(dimensions(saved?.pagePng)).toEqual([innerWidth, innerHeight]);
      expect(dimensions(saved?.findingPngs.get(0))).toEqual([32, 32]);
    }).pipe(Effect.provide(Audit.layerArtifactsMemory({ capture: "both" }))),
  );
});
