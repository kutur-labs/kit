// Input on the server, with no browser: the box it draws around the input and what it puts in
// the caps, as the HTML an app's first paint has.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Input, InputClear, type InputOptions } from "../src/components/input.ts";
import { Check, Chevron } from "../src/design/icons.ts";
import { drawn, type Message } from "./draw.ts";
import { added, atRest, properties, valueOf, withAttribute } from "./html.ts";
import { mono, narrow } from "./input.css.ts";

// One input, as a page would draw it, with the attributes a caller chains on it.
const found = (options: (h: Html.H<Message>) => InputOptions<Message>) =>
  Effect.map(
    drawn((h) => Input(h, options(h)).attrs({ name: "q", placeholder: "Find" })),
    (all) => {
      const input = withAttribute(all, "name", "q");
      const [box] = input.ancestors;

      if (box === undefined) throw new Error("The input has no element around it.");

      return { all, input, box, inside: all.filter((element) => element.ancestors[0] === box) };
    },
  );

describe("Input", () => {
  it.effect("draws the input alone in its box, and keeps what the caller chains on it", () =>
    Effect.gen(function* () {
      const { input, box, inside } = yield* found(() => ({ props: { value: "Ada" } }));

      expect(box.tag).toBe("span");
      expect(valueOf(box, "display")).toBe("grid");
      expect(inside).toEqual([input]);
      expect(input.attributes.get("placeholder")).toBe("Find");
      expect(input.attributes.get("value")).toBe("Ada");
      // A field's box: its fill, and the shadow that holds its edge and its ring.
      expect(properties(input)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
    }),
  );

  it.effect("puts an adornment before the input and one after it, each in its cap", () =>
    Effect.gen(function* () {
      const { all, input, inside } = yield* found((h) => ({
        props: { value: "" },
        leading: Check(h),
        trailing: Chevron(h),
      }));

      const [leading, middle, trailing] = inside;

      expect(inside).toHaveLength(3);
      expect(middle).toBe(input);

      for (const adornment of [leading, trailing]) {
        // It takes no pointer, so a press on it reaches the input.
        expect(adornment === undefined ? undefined : valueOf(adornment, "pointer-events")).toBe(
          "none",
        );
        // It holds the glyph, which screen readers skip.
        expect(
          all.some((element) => element.tag === "svg" && element.ancestors[0] === adornment),
        ).toBe(true);
      }

      expect(leading === undefined ? undefined : valueOf(leading, "grid-column-start")).toBe("1");
      expect(trailing === undefined ? undefined : valueOf(trailing, "grid-column-start")).toBe("3");
    }),
  );

  it.effect("gives the text a room of its own for each set of adornments", () =>
    Effect.gen(function* () {
      const paddings = yield* Effect.forEach(
        [
          () => ({}),
          (h: Html.H<Message>) => ({ leading: Check(h) }),
          (h: Html.H<Message>) => ({ trailing: Check(h) }),
          (h: Html.H<Message>) => ({ leading: Check(h), trailing: Check(h) }),
        ],
        (adornments) =>
          Effect.map(
            found((h) => ({ props: { value: "" }, ...adornments(h) })),
            ({ input }) =>
              atRest(input)
                .filter((declaration) => declaration.startsWith("padding-inline"))
                .join(";"),
          ),
      );

      expect(new Set(paddings).size).toBe(4);
    }),
  );

  it.effect("keeps the text's room while the clear button is hidden, and names the button", () =>
    Effect.gen(function* () {
      const clear = (hidden: boolean) =>
        found((h) => ({
          props: { value: "" },
          trailing: InputClear(h, { label: "Clear the search", hidden }),
        }));

      const shown = yield* clear(false);
      const hidden = yield* clear(true);
      const button = (page: typeof shown) => withAttribute(page.all, "aria-label");

      expect(button(shown).tag).toBe("button");
      expect(button(shown).attributes.get("aria-label")).toBe("Clear the search");
      expect(properties(button(shown))).not.toContain("visibility");
      // Hidden, the button is still drawn, out of sight, and the input's look is the same.
      expect(button(hidden).tag).toBe("button");
      expect(valueOf(button(hidden), "visibility")).toBe("hidden");
      expect(hidden.input.classes).toEqual(shown.input.classes);
      expect(hidden.inside).toHaveLength(shown.inside.length);
    }),
  );

  it.effect("sets the size and the caller's style on the box, and inputStyle on the input", () =>
    Effect.gen(function* () {
      const plain = yield* found(() => ({ props: { value: "" } }));

      const styled = yield* found(() => ({
        props: { value: "" },
        size: "lg",
        style: narrow,
        inputStyle: mono,
      }));

      // A size sets the box's measures, which the input inside reads.
      expect(styled.box.classes.length).toBeGreaterThan(plain.box.classes.length);
      expect(valueOf(styled.box, "max-inline-size")).toBe("12rem");
      expect(properties(styled.input)).not.toContain("max-inline-size");
      expect(atRest(styled.input)).toContain("font-family:monospace");
      expect(atRest(plain.input)).not.toContain("font-family:monospace");
    }),
  );

  it.effect("marks an invalid input and dims a disabled one, which stays disabled", () =>
    Effect.gen(function* () {
      const plain = yield* found(() => ({ props: { value: "" } }));
      const invalid = yield* found(() => ({ props: { value: "" }, invalid: true }));

      const disabled = yield* found((h) => ({
        props: { value: "", disabled: true },
        leading: Check(h),
      }));

      // An invalid input sets its edge anew and themes the ring's color token with the danger
      // color: one custom property more.
      expect(invalid.input.classes).not.toEqual(plain.input.classes);
      expect(added(invalid.input, plain.input)).toEqual([expect.stringMatching(/^--/)]);
      expect(added(plain.input, invalid.input)).toEqual([]);
      expect(properties(plain.input)).not.toContain("opacity");
      expect(valueOf(disabled.input, "opacity")).toBe(".5");
      expect(disabled.input.attributes.has("disabled")).toBe(true);
      // Its adornment is dimmed with it.
      expect(
        disabled.inside[0] === undefined ? undefined : valueOf(disabled.inside[0], "opacity"),
      ).toBe(".5");
    }),
  );
});
