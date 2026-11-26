// What FileDropStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's FileDrop writes on each part, which the State types are read from, and that it
// writes no inline declaration a part's styles would lose to. test/types/parts.ts checks the
// parts.
import { FileDrop } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "trigger"] as const;

const scene = (props: Parameters<typeof FileDrop.init>[0]) =>
  Scene.start(FileDrop, props, {
    elements: Html,
    view: (fileDrop, h) =>
      fileDrop
        .root(h.div.attr("data-testid", "root"))
        .children(fileDrop.trigger(h.button.attr("data-testid", "trigger"))),
  });

// Every state the view draws a part in: at rest, with files dragged over it, and disabled, when a
// drag over it does not show.
const scenes = () => [
  scene({}),
  scene({}).given({ dragOver: true }),
  scene({ disabled: true }).given({ dragOver: true }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) found[part]?.add(drawn.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes the data attributes FileDropStyle's states are read from", () => {
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes FileDrop's view writes changed. Read each State in src/file-drop-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    root: { "data-drag-over": [""], "data-disabled": [""] },
    trigger: { "data-disabled": [""] },
  });
});

it("@effect/ui-kit's view writes no inline style on FileDrop's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"FileDrop">()({ root: [], trigger: [] }),
  );
});
