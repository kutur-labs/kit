// What AvatarStyle relies on that no type shows: the view of @effect/ui-kit's Avatar writes no
// data attribute on its parts, so none of them has a state, and no inline declaration a part's
// styles would lose to. test/types/parts.ts checks the parts.
import { Avatar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "image", "fallback"] as const;

const scene = (props: Parameters<typeof Avatar.init>[0]) =>
  Scene.start(Avatar, props, {
    elements: Html,
    view: (avatar, h) =>
      avatar
        .root(h.span.attr("data-testid", "root"))
        .children(
          avatar.image(h.img.attr("data-testid", "image")),
          avatar.fallback(h.span.attr("data-testid", "fallback")),
        ),
  });

const source = { src: "/ada.png", srcSet: "/ada@2x.png 2x", crossOrigin: "anonymous" as const };

// Every state the view draws a part in: loading with the fallback and before its delay passed,
// loaded, failed, and without a source.
const scenes = () => [
  scene(source),
  scene({ ...source, fallbackDelay: 600 }),
  scene(source).given({ report: { source, status: "loaded" }, delayElapsed: true }),
  scene(source).given({ report: { source, status: "error" }, delayElapsed: true }),
  scene({}),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));
  const drawn = new Set<string>();

  for (const render of scenes()) {
    for (const part of parts) {
      const element = render.query(Locator.testId(part));

      if (element !== undefined) {
        found[part]?.add(element);
        drawn.add(part);
      }
    }
  }

  return { found, drawn };
};

it("@effect/ui-kit writes no data attribute on Avatar's parts, which have no state", () => {
  const { found, drawn } = seen();

  // Every part was drawn in some scene, so an attribute on any of them would show.
  expect([...drawn].sort()).toEqual([...parts].sort());

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "Avatar's view now writes data attributes. Give the part a State in src/avatar-style.ts, read from them, and document each as a State field.",
  ).toEqual({ root: {}, image: {}, fallback: {} });
});

it("@effect/ui-kit's view writes no inline style on Avatar's parts, which own nothing", () => {
  const { found } = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Avatar">()({ root: [], image: [], fallback: [] }),
  );
});
