// Avatar on the server, with no browser: the server cannot load a picture, so each avatar draws
// its fallback, in the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { sizes } from "../src/design/looks.ts";
import { People } from "./app/people.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

const page = Effect.map(HtmlServer.renderToHtml(People, {}), ({ html }) => elements(html));

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

// The avatars directly inside the element with `id`.
const avatarsIn = (all: ReadonlyArray<Rendered>, id: string) => {
  const group = withAttribute(all, "id", id);

  return all
    .filter((element) => element.ancestors[0] === group || element.ancestors[1] === group)
    .filter((element) => element.tag === "span" && element.ancestors[0]?.tag !== "span");
};

describe("Avatar", () => {
  it.effect("draws the initials in a circle for each person, and no picture", () =>
    Effect.gen(function* () {
      const all = yield* page;
      const list = avatarsIn(all, "list");

      expect(list).toHaveLength(3);
      expect(all.some((element) => element.tag === "img")).toBe(false);

      for (const avatar of list) {
        const [initials] = all.filter((element) => element.ancestors[0] === avatar);

        expect(avatar.classes).not.toEqual([]);
        expect(initials?.classes).not.toEqual([]);
        expect(initials?.attributes.get("aria-hidden")).toBe("true");
      }

      expect(
        list.map((avatar) => all.find((element) => element.ancestors[0] === avatar)?.text),
      ).toEqual(["AL", "GH", "AT"]);
    }),
  );

  it.effect("hides an avatar beside its name, and names one that stands alone", () =>
    Effect.gen(function* () {
      const all = yield* page;
      const [beside] = avatarsIn(all, "list");
      const [alone] = avatarsIn(all, "named");

      expect(beside?.attributes.get("aria-hidden")).toBe("true");
      expect(beside?.attributes.has("role")).toBe(false);
      expect(alone?.attributes.get("role")).toBe("img");
      expect(alone?.attributes.get("aria-label")).toBe("Ada Lovelace");
    }),
  );

  it.effect("overlaps a stacked avatar, and sets the size it is given", () =>
    Effect.gen(function* () {
      const all = yield* page;
      const [named] = avatarsIn(all, "named");
      const [stacked] = avatarsIn(all, "stack");
      const [small, medium, large] = avatarsIn(all, "sizes");

      expect(stacked?.classes).not.toEqual(named?.classes);
      expect(stacked?.classes.length).toBeGreaterThan(named?.classes.length ?? 0);
      expect(withAttribute(all, "id", "stack").classes).not.toEqual(
        withAttribute(all, "id", "named").classes,
      );
      expect(has(small, sizes.sm)).toBe(true);
      expect(has(medium, sizes.md)).toBe(true);
      expect(has(large, sizes.lg)).toBe(true);
      expect(has(named, sizes.md)).toBe(false);
    }),
  );
});
