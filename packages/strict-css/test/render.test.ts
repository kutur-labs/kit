// A render that a `StyleError` fails: `Render.strict` for a server, and a `MessageLog` for a
// mounted page. The view that is refused draws an element a record made by hand holds, which
// the types take and `Style.on` refuses.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { vi } from "vitest";

import * as Render from "../src/effect-ui/Render.ts";
import * as Style from "../src/effect-ui/Style.ts";
import * as Look from "../src/Look.ts";
import * as StyleError from "../src/StyleError.ts";
import { rendered } from "./h.ts";
import { classOf } from "./untyped.ts";

const card = Look.make({ display: "grid" });

const clean = rendered((h) => Style.on(h, "div", card));

// A class written to the element a record holds under a tag: a program that type-checks and is
// refused where the element is built.
const refused = rendered((h) => Style.on({ div: h.div.class("x") }, "div", card));

const threw = rendered(() => {
  throw new Error("not a style");
});

describe("Render.strict", () => {
  it.effect("fails a render with the StyleError a view threw", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(Render.strict(refused));

      expect(StyleError.isStyleError(error)).toBe(true);
      expect(error.message).toBe('Resealed {"tag":"div","class":"x"}');
    }),
  );

  it.effect("gives the page of a render that lists none", () =>
    Effect.gen(function* () {
      const page = yield* Render.strict(clean);

      expect(page.html).toContain(`class="${classOf(card)}"`);
      expect(page.failures).toEqual([]);
    }),
  );

  it.effect("leaves a failure that is no StyleError to the app", () =>
    Effect.gen(function* () {
      const page = yield* Render.strict(threw);

      expect(page.failures).toHaveLength(1);
      expect(Render.styleErrors(page)).toEqual([]);
    }),
  );
});

describe("Render.styleErrors", () => {
  it.effect("lists the StyleErrors of a render that resolved", () =>
    Effect.gen(function* () {
      const page = yield* refused;

      expect(Render.styleErrors(page).map((error) => error.message)).toEqual([
        'Resealed {"tag":"div","class":"x"}',
      ]);
    }),
  );
});

describe("Render.layer", () => {
  it.effect("gives each StyleError of a failed view to the handler, with the view's path", () =>
    Effect.gen(function* () {
      const seen: Array<readonly [string, string]> = [];

      yield* refused.pipe(
        Effect.provide(Render.layer((error, path) => seen.push([error.message, path]))),
      );

      expect(seen).toEqual([['Resealed {"tag":"div","class":"x"}', "/Page"]]);
    }),
  );

  it.effect("calls the handler for no view that drew, and for no other error", () =>
    Effect.gen(function* () {
      const seen: Array<string> = [];
      const layer = Render.layer((error) => seen.push(error.message));

      yield* clean.pipe(Effect.provide(layer));
      yield* threw.pipe(Effect.provide(layer));

      expect(seen).toEqual([]);
    }),
  );

  // With no handler the error is thrown from a task of its own, where nothing of effect/ui
  // catches it. The task is taken here in place of being run: thrown for real, it would fail
  // this file as it would stop a page's script.
  it.effect("throws the error uncaught where no handler is given", () =>
    Effect.gen(function* () {
      const tasks: Array<() => void> = [];

      const queued = vi.spyOn(globalThis, "queueMicrotask").mockImplementation((task) => {
        tasks.push(task);
      });

      yield* refused.pipe(
        Effect.provide(Render.layer()),
        Effect.ensuring(Effect.sync(() => queued.mockRestore())),
      );

      expect(tasks).toHaveLength(1);
      expect(() => tasks[0]?.()).toThrow('Resealed {"tag":"div","class":"x"}');
    }),
  );
});
