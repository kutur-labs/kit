// Field on the server, with no browser: its parts as the HTML an app's first paint has.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "../src/components/field.ts";
import { done, drawn } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { Email } from "./usage/field.ts";

const email = (model: { readonly email: string; readonly invalid: boolean }) =>
  drawn((h) => Email(h, model, done));

describe("Field", () => {
  it.effect("stacks a label, the input's box and a description in the root", () =>
    Effect.gen(function* () {
      const all = yield* email({ email: "", invalid: false });
      const label = withText(all, "Email");
      const [root] = label.ancestors;
      const input = withAttribute(all, "name", "email");

      if (root === undefined) throw new Error("The label has no element around it.");

      expect(valueOf(root, "display")).toBe("grid");
      expect(all.filter((element) => element.ancestors[0] === root).map(({ tag }) => tag)).toEqual([
        "label",
        "span",
        "p",
      ]);
      expect(within(all, root)).toContain(input);
    }),
  );

  it.effect("names the input with the label and describes it with the description", () =>
    Effect.gen(function* () {
      const all = yield* email({ email: "", invalid: false });
      const input = withAttribute(all, "name", "email");
      const description = withText(all, "We only use it to sign you in.");

      expect(withText(all, "Email").attributes.get("for")).toBe(input.attributes.get("id"));
      expect(input.attributes.get("aria-describedby")).toBe(description.attributes.get("id"));
    }),
  );

  it.effect(
    "draws the error and the danger edge while the field is invalid, and neither before",
    () =>
      Effect.gen(function* () {
        const valid = yield* email({ email: "ada@example.com", invalid: false });
        const invalid = yield* email({ email: "", invalid: true });
        const input = (all: typeof valid) => withAttribute(all, "name", "email");
        const error = withText(invalid, "Enter an email address.");

        expect(valid.some((element) => element.attributes.get("role") === "alert")).toBe(false);
        expect(error.attributes.get("role")).toBe("alert");
        // The error is a caption in another color.
        expect(properties(error)).toEqual(
          properties(withText(invalid, "We only use it to sign you in.")),
        );
        expect(valueOf(error, "color")).not.toBe(
          valueOf(withText(invalid, "We only use it to sign you in."), "color"),
        );
        expect(input(invalid).attributes.get("aria-invalid")).toBe("true");
        expect(input(invalid).classes).not.toEqual(input(valid).classes);
      }),
  );

  it.effect("dims and disables the input of a disabled field, and hides its error", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) =>
        Field(h, {
          props: { invalid: true, disabled: true, described: true },
          view: (field) =>
            FieldRoot(h, field, { size: "lg" }).children(
              FieldLabel(h, field).children("Email"),
              FieldInput(h, field, { props: { value: "" } }).attr("name", "email"),
              FieldDescription(h, field).children("We only use it to sign you in."),
              FieldError(h, field)?.children("Enter an email address."),
            ),
        }),
      );

      const input = withAttribute(all, "name", "email");

      expect(input.attributes.has("disabled")).toBe(true);
      expect(valueOf(input, "opacity")).toBe(".5");
      expect(all.some((element) => element.attributes.get("role") === "alert")).toBe(false);
      // A disabled field shows no verdict: the input's edge is the one it has at rest.
      expect(input.classes).toEqual(
        withAttribute(
          yield* drawn((h) =>
            Field(h, {
              props: { disabled: true },
              view: (field) =>
                FieldRoot(h, field).children(
                  FieldInput(h, field, { props: { value: "" } }).attr("name", "email"),
                ),
            }),
          ),
          "name",
          "email",
        ).classes,
      );
    }),
  );

  it.effect("sets the size on the root, which every part reads", () =>
    Effect.gen(function* () {
      const sized = (size: "sm" | "lg" | undefined) =>
        Effect.map(
          drawn((h) =>
            Field(h, {
              props: {},
              view: (field) =>
                FieldRoot(h, field, { size }).children(FieldLabel(h, field).children("Email")),
            }),
          ),
          (all) => withText(all, "Email").ancestors[0]?.classes ?? [],
        );

      const [plain, small, large] = yield* Effect.all([sized(undefined), sized("sm"), sized("lg")]);

      // A size is a theme of the box's measures: classes the plain root does not have.
      expect(small.length).toBeGreaterThan(plain.length);
      expect(small).not.toEqual(large);
    }),
  );
});
