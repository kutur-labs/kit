import { CheckboxGroup, Field } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { CheckboxGroupStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// The flag's style sets its own property, so StyleX keeps its class beside the root's.
const s = stylex.create({
  root: { display: "grid", gap: 4 },
  disabled: { opacity: 0.5 },
});

const look = {
  root: (state) => [s.root, state.disabled && s.disabled],
} satisfies CheckboxGroupStyle.Styles;

const Choices = CheckboxGroupStyle.styled(CheckboxGroup, look);

// A second styles object that sets a property the first sets on the root.
const later = stylex.create({ root: { gap: 8 } });

const Relooked = CheckboxGroupStyle.styled(CheckboxGroup, look, { root: later.root });

const Props = Schema.Struct({
  disabled: Schema.optional(Schema.Boolean),
  fieldDisabled: Schema.optional(Schema.Boolean),
});

const basket = (Styled: typeof Choices) =>
  Html.component({
    name: "Basket",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Field(h, {
        props: { disabled: h.props.fieldDisabled },
        view: (field) =>
          Styled(h, {
            props: { value: ["apple"], disabled: h.props.disabled },
            onEmit: { Updated: () => undefined },
            view: (checkboxGroup) =>
              h.div(
                // The app's own classes: one on the builder it passes in, replaced by one chained
                // after.
                checkboxGroup
                  .root(h.div.class("before").attr("data-testid", "root"))
                  .class("after"),
                // The root drawn as the field's group, as @effect/ui-kit documents.
                checkboxGroup.root(field.group(h.div.attr("data-testid", "in-field"))),
              ),
          }),
      }),
  });

const Basket = basket(Choices);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The root's classes, without the class the app chained on the part's result.
const rootClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "root").filter((token) => token !== "after");

describe("CheckboxGroupStyle.styled", () => {
  it("styles the root by the disabled prop", () => {
    const scene = Scene.start(Basket, {});

    expect(rootClasses(scene)).toEqual(tokensOf(s.root));

    scene.props({ disabled: true });
    expect(rootClasses(scene)).toEqual(tokensOf(s.root, s.disabled));
  });

  it("reads the group's own disabled on a root that is also a field's group", () => {
    const scene = Scene.start(Basket, { fieldDisabled: true });

    expect(classes(scene, "in-field")).toEqual(tokensOf(s.root));

    scene.props({ fieldDisabled: true, disabled: true });
    expect(classes(scene, "in-field")).toEqual(tokensOf(s.root, s.disabled));
  });

  it("keeps its class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Basket, { disabled: true });

    expect(classes(scene, "root")).toEqual(["after", ...tokensOf(s.root, s.disabled)].sort());
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(basket(Relooked), { disabled: true });

    // One gap class, the later layer's, with the earlier layer's other properties.
    expect(rootClasses(scene)).toEqual(tokensOf(s.root, s.disabled, later.root));
    expect(tokensOf(s.root, later.root)).not.toEqual(tokensOf(s.root));
    expect(tokensOf(s.root, later.root)).toHaveLength(tokensOf(s.root).length);
  });
});
