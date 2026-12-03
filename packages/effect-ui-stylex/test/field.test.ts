// Field on the server, with no browser: the label, the control, the description and the error
// its drawn elements compose, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, field, sizes } from "../src/design/looks.ts";
import { Account } from "./app/account.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Account.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Account, props), ({ html }) => {
    const all = elements(html);

    return {
      all,
      label: withText(all, "Email"),
      input: withAttribute(all, "name", "email"),
      description: withText(all, "We only use it to sign you in."),
      error: all.find((element) => element.attributes.get("role") === "alert"),
    };
  });

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  element !== undefined &&
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

describe("Field", () => {
  it.effect("stacks a label, the input's box and a description in the root, each in a look", () =>
    Effect.gen(function* () {
      const { all, label, input, description, error } = yield* page({ email: "ada@example.com" });
      const root = label.ancestors[0];

      expect(root?.tag).toBe("div");
      expect(has(root, field.root)).toBe(true);
      expect(all.filter((element) => element.ancestors[0] === root)).toEqual([
        label,
        input.ancestors[0],
        description,
      ]);
      expect(has(label, field.label)).toBe(true);
      expect(has(description, field.caption)).toBe(true);
      expect(error).toBeUndefined();
    }),
  );

  it.effect("names the input with the label and describes it with the description", () =>
    Effect.gen(function* () {
      const { label, input, description } = yield* page({ email: "" });

      expect(label.tag).toBe("label");
      expect(label.attributes.get("for")).toBe(input.attributes.get("id"));
      expect(input.attributes.get("aria-describedby")).toBe(description.attributes.get("id"));
      // What the caller chained on the input is on the input.
      expect(input.attributes.get("type")).toBe("email");
      expect(input.attributes.has("aria-invalid")).toBe(false);
    }),
  );

  it.effect(
    "draws the error and the danger edge while the field is invalid, and neither before",
    () =>
      Effect.gen(function* () {
        const valid = yield* page({ email: "ada", submitted: false });
        const invalid = yield* page({ email: "ada", submitted: true });

        expect(valid.error).toBeUndefined();
        expect(has(valid.input, field.invalid)).toBe(false);

        expect(invalid.error?.text).toBe("Enter an email address.");
        expect(has(invalid.error, field.error)).toBe(true);
        expect(has(invalid.description, field.error)).toBe(false);
        expect(invalid.input.attributes.get("aria-invalid")).toBe("true");
        expect(has(invalid.input, field.invalid)).toBe(true);
        expect(invalid.input.attributes.get("aria-describedby")?.split(" ")).toContain(
          invalid.error?.attributes.get("id"),
        );
      }),
  );

  it.effect("dims and disables the input of a disabled field, and hides its error", () =>
    Effect.gen(function* () {
      const enabled = yield* page({ email: "ada", submitted: true });
      const disabled = yield* page({ email: "ada", submitted: true, disabled: true });

      expect(has(enabled.input, control.disabled)).toBe(false);
      expect(has(disabled.input, control.disabled)).toBe(true);
      // What the field is for still reads: the label and the description keep their look.
      expect(disabled.label.classes).toEqual(enabled.label.classes);
      expect(disabled.description.classes).toEqual(enabled.description.classes);
      expect(disabled.input.attributes.has("disabled")).toBe(true);
      // A disabled field keeps its verdict and shows none.
      expect(disabled.error).toBeUndefined();
      expect(has(disabled.input, field.invalid)).toBe(false);
    }),
  );

  it.effect("sets the size on the root, which every part reads", () =>
    Effect.gen(function* () {
      const plain = yield* page({ email: "" });
      const large = yield* page({ email: "", size: "lg" });
      const rootOf = ({ label }: typeof plain) => label.ancestors[0];

      expect(has(rootOf(plain), sizes.lg)).toBe(false);
      expect(has(rootOf(large), sizes.lg)).toBe(true);
      // The input's box takes no size of its own: it reads the root's.
      expect(has(large.input.ancestors[0], sizes.lg)).toBe(false);
    }),
  );
});
