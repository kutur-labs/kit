// Runs in Chromium: the Input's look as the browser computes it, and what only layout shows: the
// box keeps its size and its text its room as the clear button comes and goes.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Account } from "../app/account.ts";
import { colorOf, container, eventually, focusByKeyboard, media, ringOf } from "./page.ts";

type Props = typeof Account.props.Type;

const input = page.getByRole("textbox", { name: "Email" });

const clear = (root: Element) => {
  const button = root.querySelector<HTMLElement>('button[aria-label="Clear the email"]');

  if (button === null) throw new Error("The page draws no clear button.");

  return button;
};

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Account, props, root);

    return root;
  });

// Where everything a change could move lies: the field's box, the input over it, the icon, the
// button beside the field, and the room the input leaves its text.
const layout = (root: Element) => {
  const element = input.element();
  const { paddingLeft, paddingRight } = getComputedStyle(element);

  const box = (target: Element | null | undefined) =>
    JSON.stringify(target?.getBoundingClientRect());

  return {
    field: box(element.parentElement),
    input: box(element),
    icon: box(element.parentElement?.querySelector("svg")),
    clear: box(clear(root)),
    next: box(page.getByRole("button", { name: "Continue" }).element()),
    room: `${paddingLeft} ${paddingRight}`,
  };
};

it.live("draws a field: its fill, its text in the text color and a muted placeholder", () =>
  Effect.gen(function* () {
    yield* mounted({ email: "" });

    const element = input.element();
    const computed = getComputedStyle(element);

    // Forced colors keep a translucent fill's alpha over the page's color.
    if (!media.forcedColors) expect(computed.backgroundColor).toBe(colorOf("field"));
    expect(computed.color).toBe(colorOf("fg"));
    expect(computed.borderTopWidth).toBe("0px");
    // A light weight quiets the value, which a variable font draws and a static one rounds.
    expect(computed.fontWeight).toBe("380");
    // Safari on a phone zooms into a field whose text is under 16px.
    expect(computed.fontSize).toBe(media.coarse ? "16px" : "14px");

    // Forced colors draw both in one color.
    if (!media.forcedColors) {
      expect(getComputedStyle(element, "::placeholder").color).toBe(colorOf("fgMuted"));
    }
  }),
);

it.live(
  "keeps the field, its text's room and its neighbours still as the clear button comes and goes",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted({ email: "" });
      const empty = layout(root);

      // Hidden, the button is out of sight and out of the tab order, and keeps its place.
      expect(getComputedStyle(clear(root)).visibility).toBe("hidden");

      yield* Effect.promise(() => input.fill("ada@example.com"));
      yield* eventually(() => getComputedStyle(clear(root)).visibility, "visible");
      expect(layout(root)).toEqual(empty);

      yield* Effect.promise(() => page.elementLocator(clear(root)).click());
      yield* eventually(() => getComputedStyle(clear(root)).visibility, "hidden");
      expect(input.element()).toHaveValue("");
      expect(layout(root)).toEqual(empty);
    }),
);

it.live("fills the end cap with the clear button, its cross where an icon would be", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ email: "ada@example.com" });
    const field = input.element().getBoundingClientRect();
    const button = clear(root).getBoundingClientRect();
    const cross = clear(root).querySelector("svg")?.getBoundingClientRect();
    const icon = input.element().parentElement?.querySelector("svg")?.getBoundingClientRect();

    // As wide as the field is tall, at the field's end and over its whole height.
    expect([button.width, button.height, button.top]).toEqual([
      field.height,
      field.height,
      field.top,
    ]);
    expect(button.right).toBe(field.right);
    // The cross is as far from the field's end as the icon is from its start.
    expect(field.right - (cross?.right ?? 0)).toBe((icon?.left ?? 0) - field.left);
    expect(cross?.width).toBe(icon?.width);
  }),
);

it.live("puts a press on the icon in the field", () =>
  Effect.gen(function* () {
    yield* mounted({ email: "" });

    const element = input.element();
    const field = element.getBoundingClientRect();
    const icon = element.parentElement?.querySelector("svg")?.getBoundingClientRect();

    if (icon === undefined) throw new Error("The field draws no icon.");

    const x = icon.left + icon.width / 2;
    const y = icon.top + icon.height / 2;

    // The icon lies over the input and takes no pointer, so the input is what is pressed there.
    expect(document.elementFromPoint(x, y)).toBe(element);
    yield* Effect.promise(() =>
      userEvent.click(element, { position: { x: x - field.left, y: y - field.top } }),
    );
    expect(element).toHaveFocus();
  }),
);

it.live("shows the ring on the focused input, in the danger color while it is invalid", () =>
  Effect.gen(function* () {
    yield* mounted({ email: "ada", submitted: true });

    const element = input.element();

    expect(element.getAttribute("aria-invalid")).toBe("true");
    expect(ringOf(element, "danger")).toBeUndefined();

    yield* focusByKeyboard(element);
    // Forced colors have no danger color: the ring is the system's there.
    expect(ringOf(element, media.forcedColors ? "ring" : "danger")).toBe("outside");

    // Past the ring's two layers, the edge at rest: a whole pixel of the danger color.
    if (!media.forcedColors) {
      expect(getComputedStyle(element).boxShadow).toContain(`${colorOf("danger")} 0px 0px 0px 1px`);
    }
  }),
);

it.live("shows the ring inside the focused clear button, which the field's end would clip", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ email: "ada@example.com" });

    yield* focusByKeyboard(clear(root));
    expect(ringOf(clear(root))).toBe("inside");
  }),
);

it.live("dims a disabled input and its icon, and takes the pointer from it", () =>
  Effect.gen(function* () {
    yield* mounted({ email: "ada@example.com", disabled: true });

    const element = input.element();
    const icon = element.parentElement?.querySelector("svg")?.parentElement;

    expect(element).toBeDisabled();
    expect(getComputedStyle(element).opacity).toBe("0.5");
    expect(getComputedStyle(element).pointerEvents).toBe("none");
    expect(getComputedStyle(icon ?? element).opacity).toBe("0.5");
  }),
);
