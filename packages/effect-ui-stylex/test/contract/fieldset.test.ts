import { Fieldset } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { FieldsetStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and the flag's style sets its own property, so StyleX keeps the flag's class, and a
// part that got the other part's styles shows.
const s = stylex.create({
  root: { padding: 16 },
  legend: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
});

const look = {
  root: (state) => [s.root, state.disabled && s.disabled],
  legend: (state) => [s.legend, state.disabled && s.disabled],
} satisfies FieldsetStyle.Styles;

const Section = FieldsetStyle.styled(Fieldset, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({ root: { padding: 24 }, legend: { fontWeight: 400 } });

const Relooked = FieldsetStyle.styled(Fieldset, look, { root: later.root, legend: later.legend });

const Props = Schema.Struct({ disabled: Schema.optional(Schema.Boolean) });

const billing = (Styled: typeof Section) =>
  Html.component({
    name: "Billing",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (fieldset) =>
          fieldset.root(h.fieldset.attr("data-testid", "root")).children(
            // The app's own classes: one on the builder it passes in, replaced by one chained
            // after.
            fieldset
              .legend(h.div.class("before").attr("data-testid", "legend"))
              .class("after")
              .children("Billing details"),
          ),
      }),
  });

const Billing = billing(Section);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The legend's classes, without the class the app chained on the part's result.
const legendClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "legend").filter((token) => token !== "after");

describe("FieldsetStyle.styled", () => {
  it("styles both parts by the disabled prop", () => {
    const scene = Scene.start(Billing, {});

    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(legendClasses(scene)).toEqual(tokensOf(s.legend));

    scene.props({ disabled: true });
    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.disabled));
    expect(legendClasses(scene)).toEqual(tokensOf(s.legend, s.disabled));
  });

  it("keeps the legend's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Billing, { disabled: true });

    expect(classes(scene, "legend")).toEqual(["after", ...tokensOf(s.legend, s.disabled)].sort());
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(billing(Relooked), { disabled: true });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.disabled));
    expect(legendClasses(scene)).toEqual(tokensOf(later.legend, s.disabled));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "legend"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });
});
