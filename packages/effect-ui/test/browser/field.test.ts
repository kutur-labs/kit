// Runs in Chromium: the Field's stack as the browser lays it out, and its secondary text, quiet
// by its weight and its color at the size of the control's.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Account } from "../app/account.ts";
import { colorOf, container, media } from "./page.ts";

type Props = typeof Account.props.Type;

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Account, props, root);

    const part = (text: string) => {
      const found = [...root.querySelectorAll<HTMLElement>("label, p")].find(
        (element) => element.textContent === text,
      );

      if (found === undefined) throw new Error(`The page draws no "${text}".`);

      return found;
    };

    return { root, part, input: page.getByRole("textbox", { name: "Email" }).element() };
  });

it.live("stacks the label, the field and the caption a gap apart", () =>
  Effect.gen(function* () {
    const { part, input } = yield* mounted({ email: "" });
    const label = part("Email").getBoundingClientRect();
    const field = input.getBoundingClientRect();
    const caption = part("We only use it to sign you in.").getBoundingClientRect();

    expect(field.top - label.bottom).toBe(6);
    expect(caption.top - field.bottom).toBe(6);
    // One line each, of the control's: the label is as tall as the field's icon.
    expect(label.height).toBe(18);
    expect(caption.height).toBe(18);
  }),
);

it.live("quiets the label and the caption by weight and color, at the size of the value", () =>
  Effect.gen(function* () {
    const { part } = yield* mounted({ email: "" });
    const label = getComputedStyle(part("Email"));
    const caption = getComputedStyle(part("We only use it to sign you in."));

    expect([label.fontSize, caption.fontSize]).toEqual(["14px", "14px"]);
    expect([label.fontWeight, caption.fontWeight]).toEqual(["380", "360"]);
    expect(label.color).toBe(colorOf("fg"));

    // Forced colors draw both in one color.
    expect(caption.color === label.color).toBe(media.forcedColors);

    if (!media.forcedColors) expect(caption.color).toBe(colorOf("fgMuted"));
  }),
);

it.live(
  "draws the error under the description once the field is invalid, in the danger color",
  () =>
    Effect.gen(function* () {
      const { root, part } = yield* mounted({ email: "ada" });

      expect(root.querySelector("[role=alert]")).toBeNull();

      yield* Effect.promise(() => page.getByRole("button", { name: "Continue" }).click());
      yield* Effect.promise(() => expect.element(page.getByRole("alert")).toBeVisible());

      const error = part("Enter an email address.");
      const description = part("We only use it to sign you in.");

      expect(error.getBoundingClientRect().top - description.getBoundingClientRect().bottom).toBe(
        6,
      );
      expect(getComputedStyle(error).color).toBe(colorOf("danger"));
      expect(getComputedStyle(error).fontSize).toBe("14px");
      // The error starts where the description does.
      expect(getComputedStyle(error).paddingLeft).toBe(getComputedStyle(description).paddingLeft);
    }),
);

it.live("dims the control of a disabled field, and leaves what names and explains it", () =>
  Effect.gen(function* () {
    const { part, input } = yield* mounted({ email: "ada@example.com", disabled: true });

    expect(getComputedStyle(input).opacity).toBe("0.5");

    for (const element of [part("Email"), part("We only use it to sign you in.")]) {
      expect(getComputedStyle(element).opacity, element.tagName).toBe("1");
    }
  }),
);
