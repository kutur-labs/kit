// Fieldset and Form on the server, with no browser: the form, the fieldset with its legend and
// the fields in it, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field } from "../src/design/looks.ts";
import { Signup } from "./app/signup.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Signup.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Signup, props), ({ html }) => elements(html));

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  element !== undefined &&
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

describe("Fieldset", () => {
  it.effect("draws a <fieldset> named by its legend, around the fields, each in a look", () =>
    Effect.gen(function* () {
      const all = yield* page({});
      const fieldset = withAttribute(all, "aria-labelledby");
      const legend = withText(all, "Contact");

      expect(fieldset.tag).toBe("fieldset");
      expect(fieldset.attributes.get("aria-labelledby")).toBe(legend.attributes.get("id"));
      expect(legend.ancestors[0]).toBe(fieldset);
      expect(fieldset.classes).not.toEqual([]);
      expect(legend.classes).not.toEqual([]);
      // The fields are its children: a field's root holds a label and its input's box.

      const roots = all.filter(
        (element) => element.ancestors[0] === fieldset && has(element, field.root),
      );

      expect(roots).toHaveLength(2);
    }),
  );

  it.effect("disables the fieldset and every control in it, and keeps the legend's look", () =>
    Effect.gen(function* () {
      const enabled = yield* page({});
      const disabled = yield* page({ disabled: true });
      const name = (all: ReadonlyArray<Rendered>) => withAttribute(all, "name", "name");

      expect(withAttribute(disabled, "aria-labelledby").attributes.has("disabled")).toBe(true);
      expect(withAttribute(enabled, "aria-labelledby").attributes.has("disabled")).toBe(false);
      expect(has(name(disabled), control.disabled)).toBe(true);
      expect(has(name(enabled), control.disabled)).toBe(false);
      // What the group is for still reads: the legend keeps its look.
      expect(withText(disabled, "Contact").classes).toEqual(withText(enabled, "Contact").classes);
    }),
  );
});

describe("Form", () => {
  it.effect(
    "draws a <form> the browser does not validate, its fields and its actions in looks",
    () =>
      Effect.gen(function* () {
        const all = yield* page({});
        const form = all.find((element) => element.tag === "form");
        const submit = withText(all, "Sign up");
        const actions = submit.ancestors[0];

        expect(form?.attributes.has("novalidate")).toBe(true);
        expect(form?.classes).not.toEqual([]);
        expect(submit.attributes.get("type")).toBe("submit");
        expect(actions?.ancestors[0]).toBe(form);
        expect(actions?.classes).not.toEqual([]);
        expect(all.find((element) => element.tag === "output")?.ancestors[0]).toBe(actions);
      }),
  );
});
