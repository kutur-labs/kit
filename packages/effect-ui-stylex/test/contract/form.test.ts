import { Form } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { FormStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

const s = stylex.create({ root: { display: "grid", gap: 8 } });

const look = { root: s.root } satisfies FormStyle.Styles;

const Sheet = FormStyle.styled(Form, look);

// A second styles object that sets a property the first sets on the root.
const later = stylex.create({ root: { gap: 16 } });

const Relooked = FormStyle.styled(Form, look, { root: later.root });

const signup = (Styled: typeof Sheet) =>
  Html.component({
    name: "Signup",
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        onEmit: () => undefined,
        view: (form) =>
          // The app's own classes: one on the builder it passes in, replaced by one chained after.
          form
            .root(h.form.class("before").attr("data-testid", "root"))
            .class("after")
            .children(h.input.attr("name", "email")),
      }),
  });

const classes = (scene: Scene.Steps.Any) => classesOf(scene.get(Locator.testId("root")));

describe("FormStyle.styled", () => {
  it("styles the form, and keeps its class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(signup(Sheet), {});

    expect(classes(scene)).toEqual(["after", ...tokensOf(s.root)].sort());
    // The part still got the builder: @effect/ui-kit wrote its own attribute on it.
    expect(scene.get(Locator.testId("root")).attrs).toMatchObject({ novalidate: "" });
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(signup(Relooked), {});

    // One gap class, the later layer's, with the earlier layer's other property.
    expect(classes(scene)).toEqual(["after", ...tokensOf(s.root, later.root)].sort());
    expect(tokensOf(s.root, later.root)).not.toEqual(tokensOf(s.root));
    expect(tokensOf(s.root, later.root)).toHaveLength(tokensOf(s.root).length);
  });
});
