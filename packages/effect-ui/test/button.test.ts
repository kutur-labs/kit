// Button on the server, with no browser: what it draws, as the HTML an app's first paint has.
import { describe, expect, it } from "@effect/vitest";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import { Effect } from "effect";

import { button } from "../src/components/button.css.ts";
import { Button, type ButtonOptions } from "../src/components/button.ts";
import { flush, wide } from "./button.css.ts";
import { drawn } from "./draw.ts";
import { atRest, properties, valueOf, withText } from "./html.ts";

const variants = ["solid", "outline", "soft", "ghost"] as const;

const tones = ["neutral", "accent", "danger"] as const;

const sizes = ["sm", "md", "lg"] as const;

// One button, as a page would draw it.
const saved = (options: ButtonOptions<never>) =>
  Effect.map(
    drawn((h) => Button(h, options).children("Save")),
    (all) => withText(all, "Save"),
  );

describe("Button", () => {
  it.effect("draws a look of its own for each variant, tone and size", () =>
    Effect.gen(function* () {
      const looks = variants.flatMap((variant) =>
        tones.flatMap((tone) => sizes.map((size) => ({ variant, tone, size }))),
      );

      const classes = yield* Effect.forEach(looks, (look) =>
        Effect.map(saved(look), (drawn) => drawn.classes.join(" ")),
      );

      expect(classes.every((list) => list !== "")).toBe(true);
      expect(new Set(classes).size).toBe(looks.length);
    }),
  );

  it.effect("draws another element with the recipe a Button is drawn with", () =>
    Effect.gen(function* () {
      const look = { variant: "soft", tone: "accent", size: "lg", icon: "only" } as const;
      const pressable = yield* saved(look);

      const [link] = yield* Effect.map(
        drawn((h) =>
          Style.on(h, "a", button, {
            props: { ...look, active: undefined, disabled: undefined },
          })
            .attr("href", "/docs")
            .children("Docs"),
        ),
        (all) => all.filter(({ tag }) => tag === "a"),
      );

      expect(link?.classes).toEqual(pressable.classes);
      // The defaults are a look of their own, not this one.
      expect((yield* saved({})).classes).not.toEqual(pressable.classes);
    }),
  );

  it.effect("draws a caller's override over the look's own value of a property", () =>
    Effect.gen(function* () {
      const plain = yield* saved({});
      const restyled = yield* saved({ style: Override.compose(wide, flush) });

      expect(valueOf(plain, "inline-size")).toBeUndefined();
      expect(atRest(restyled)).toContain("inline-size:100%");
      // The look's own padding is still declared: the override's two sides are in the layer
      // above it, in classes of their own.
      expect(atRest(restyled)).toEqual(expect.arrayContaining([...atRest(plain)]));
      expect(atRest(restyled)).toEqual(
        expect.arrayContaining(["padding-inline-start:0", "padding-inline-end:0"]),
      );
      expect(
        Sheet.classes()
          .filter(
            ({ className }) =>
              restyled.classes.includes(className) && !plain.classes.includes(className),
          )
          .every(({ override }) => override),
      ).toBe(true);
    }),
  );

  it.effect("dims a disabled button and keeps it a button", () =>
    Effect.gen(function* () {
      const disabled = yield* saved({ props: { disabled: true } });
      const enabled = yield* saved({ props: { disabled: false } });

      expect(disabled.tag).toBe("button");
      expect(disabled.attributes.has("disabled")).toBe(true);
      expect(valueOf(disabled, "opacity")).toBe(".5");
      expect(valueOf(disabled, "pointer-events")).toBe("none");
      expect(properties(enabled)).not.toContain("opacity");
      expect(properties(enabled)).not.toContain("pointer-events");
    }),
  );

  it.effect("keeps the fill it has under the pointer while it is active", () =>
    Effect.gen(function* () {
      const resting = yield* saved({ variant: "ghost" });
      const active = yield* saved({ variant: "ghost", active: true });

      expect(valueOf(resting, "background-color")).toBe("transparent");
      expect(valueOf(active, "background-color")).not.toBe("transparent");
      expect(valueOf(active, "background-color")).toBeDefined();
    }),
  );
});
