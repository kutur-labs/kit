// Separator on the server, with no browser: a hairline with its role, and a vertical one drawn
// apart.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Separator } from "../src/components/separator.ts";
import { drawn } from "./draw.ts";
import { properties, valueOf, withAttribute } from "./html.ts";
import { thick } from "./separator.css.ts";

const rules = Effect.map(
  drawn((h) =>
    h.div.children(
      Separator(h).id("across"),
      Separator(h, { props: { orientation: "vertical" } }).id("down"),
      Separator(h).id("decorative").attr("role", "none"),
      Separator(h, { style: thick }).id("restyled"),
    ),
  ),
  (all) => (id: string) => withAttribute(all, "id", id),
);

describe("Separator", () => {
  it.effect("draws a horizontal hairline announced as a separator", () =>
    Effect.gen(function* () {
      const across = (yield* rules)("across");

      expect(across.tag).toBe("div");
      expect(across.attributes.get("role")).toBe("separator");
      expect(across.attributes.get("aria-orientation")).toBe("horizontal");
      expect(valueOf(across, "block-size")).toBe("1px");
      expect(properties(across)).not.toContain("inline-size");
      // It spans its container whatever the container aligns its items to.
      expect(valueOf(across, "align-self")).toBe("stretch");
    }),
  );

  it.effect("draws a vertical one by its orientation", () =>
    Effect.gen(function* () {
      const down = (yield* rules)("down");

      expect(down.attributes.get("aria-orientation")).toBe("vertical");
      expect(valueOf(down, "inline-size")).toBe("1px");
      expect(properties(down)).not.toContain("block-size");
    }),
  );

  it.effect("keeps a decorative line out of the accessibility tree, and its look", () =>
    Effect.gen(function* () {
      const at = yield* rules;

      expect(at("decorative").attributes.get("role")).toBe("none");
      expect(at("decorative").attributes.has("aria-orientation")).toBe(false);
      expect(at("decorative").classes).toEqual(at("across").classes);
    }),
  );

  it.effect("draws the caller's override over its own", () =>
    Effect.gen(function* () {
      const at = yield* rules;

      expect(valueOf(at("restyled"), "block-size")).toBe("2px");
      expect(valueOf(at("restyled"), "background-color")).toBe(
        valueOf(at("across"), "background-color"),
      );
    }),
  );
});
