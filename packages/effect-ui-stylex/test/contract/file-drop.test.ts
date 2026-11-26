import { FileDrop } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { FileDropStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { borderStyle: "dashed" },
  trigger: { cursor: "pointer" },
  dragOver: { backgroundColor: "aliceblue" },
  disabled: { opacity: 0.5 },
});

const look = {
  root: (state) => [s.root, state.dragOver && s.dragOver, state.disabled && s.disabled],
  trigger: (state) => [s.trigger, state.disabled && s.disabled],
} satisfies FileDropStyle.Styles;

const Photos = FileDropStyle.styled(FileDrop, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { borderStyle: "solid" },
  trigger: { cursor: "copy" },
});

const Relooked = FileDropStyle.styled(FileDrop, look, {
  root: later.root,
  trigger: later.trigger,
});

const Props = Schema.Struct({ disabled: Schema.optional(Schema.Boolean) });

const upload = (Styled: typeof Photos) =>
  Html.component({
    name: "Upload",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        onEmit: { Picked: () => undefined, Rejected: () => undefined },
        view: (fileDrop) =>
          h.div(
            fileDrop
              .root(h.div.class("before").attr("data-testid", "root"))
              .class("after")
              .children(fileDrop.trigger(h.button.attr("data-testid", "trigger"))),
            // Both parts on one button, as @effect/ui-kit documents: the root is applied last.
            fileDrop.root(fileDrop.trigger(h.button)).attr("data-testid", "both"),
          ),
      }),
  });

const Upload = upload(Photos);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The root's classes, without the class the app chained on the part's result.
const rootClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "root").filter((token) => token !== "after");

describe("FileDropStyle.styled", () => {
  it.each([
    { phase: "at rest", props: {}, dragOver: false, root: [], trigger: [] },
    { phase: "dragged over", props: {}, dragOver: true, root: [s.dragOver], trigger: [] },
    {
      phase: "disabled",
      props: { disabled: true },
      dragOver: false,
      root: [s.disabled],
      trigger: [s.disabled],
    },
    {
      phase: "disabled while files are dragged over it",
      props: { disabled: true },
      dragOver: true,
      root: [s.disabled],
      trigger: [s.disabled],
    },
  ])(
    "styles the root and the trigger of a drop zone $phase",
    ({ props, dragOver, root, trigger }) => {
      const scene = Scene.start(Upload, props).givenChild(FileDrop, { dragOver });

      expect(rootClasses(scene)).toEqual(tokensOf(s.root, root));
      expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
    },
  );

  it("resolves the root's and the trigger's styles as one list on a button that is both", () => {
    const scene = Scene.start(Upload, { disabled: true }).givenChild(FileDrop, { dragOver: false });

    expect(classes(scene, "both")).toEqual(tokensOf(s.trigger, s.root, s.disabled));
    // One opacity class: both parts' disabled style, once.
    expect(classes(scene, "both")).toHaveLength(3);
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(upload(Relooked), {}).givenChild(FileDrop, { dragOver: true });

    expect(rootClasses(scene)).toEqual(tokensOf(later.root, s.dragOver));
    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "trigger"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the root's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Upload, {});

    expect(classes(scene, "root")).toEqual(["after", ...tokensOf(s.root)].sort());
  });
});
