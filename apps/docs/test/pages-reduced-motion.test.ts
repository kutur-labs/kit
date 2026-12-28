// The docs' pages in the reduced-motion variation: pages.ts holds the tests of the seven.
import { expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

import { useDocs } from "./docs.ts";
import { pagesIn } from "./pages.ts";

pagesIn("reduced-motion");

const { open } = useDocs();

// The audit does not measure scrolling. The reset in app.css reaches a scroll whose behavior the
// page's CSS decides. It does not reach a script that asks for `behavior: "smooth"`.
it.effect("turns off a smooth scroll set by a class", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variation("reduced-motion"), "/");

    const read = () =>
      page.locator("main").evaluate((node) => {
        node.classList.add("scroll-smooth");

        return getComputedStyle(node).scrollBehavior;
      });

    const [reduced, full] = yield* Effect.promise(async () => {
      // The utility as Tailwind writes it. The build has none, since no source file uses it.
      await page.addStyleTag({
        content: "@layer utilities { .scroll-smooth { scroll-behavior: smooth } }",
      });
      const reduced = await read();
      await page.emulateMedia({ reducedMotion: "no-preference" });

      return [reduced, await read()];
    });

    expect(reduced).toBe("auto");
    expect(full).toBe("smooth");
  }),
);
