// What the docs turn off for a reader who asked for less motion and the audit does not measure.
import { expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

import { useDocs } from "./docs.ts";

const { open } = useDocs();

// The reset in app.css reaches a scroll whose behavior the page's CSS decides. It does not reach a
// script that asks for `behavior: "smooth"`.
it.effect("turns off a smooth scroll set by a utility", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variation("reduced-motion"), "/");

    const read = () =>
      page.locator(".kit-home").evaluate((node) => getComputedStyle(node).scrollBehavior);

    const [reduced, full] = yield* Effect.promise(async () => {
      // The layer of Tailwind's utilities, and a class, as a utility is one. Tailwind reads this file
      // too and would write a utility that it names into the site's stylesheet, so the rule names a
      // class of the homepage that is no utility.
      await page.addStyleTag({
        content: "@layer utilities { .kit-home { scroll-behavior: smooth } }",
      });
      const reduced = await read();
      await page.emulateMedia({ reducedMotion: "no-preference" });

      return [reduced, await read()];
    });

    expect(reduced).toBe("auto");
    expect(full).toBe("smooth");
  }),
);
