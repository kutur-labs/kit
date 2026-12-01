// Runs in Chromium, once per variation: the audit of the components as pages draw them, in
// light and dark, under reduced motion and forced colors, at 320px and under a finger. Each page
// also passes the rule for a class that an inline style of @effect/ui-kit's shadows, and shows
// the library's focus ring on every tab stop.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import { hairline } from "@kutur-kit/effect-ui/testing";
import { Effect, type Scope } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Account } from "../app/account.ts";
import { Actions } from "../app/actions.ts";
import { Measures } from "../app/measures.ts";
import { Project } from "../app/project.ts";
import { Region } from "../app/region.ts";
import { Settings } from "../app/settings.ts";
import { colorOf, container, eventually, media, unringed } from "./page.ts";

recordMotion();

// Each test, then the library's focus ring on every tab stop of the page it left.
const audited = <E>(name: string, test: () => Effect.Effect<void, E, Scope.Scope>) =>
  it.live(name, () =>
    Effect.gen(function* () {
      yield* test();
      expect(yield* unringed).toEqual([]);
    }),
  );

// @effect/ui-kit sizes a list laid over its trigger inline, and leaves both to the look beside it.
const sometimes = { "[role=listbox]": ["max-height", "overflow-y"] };

// `root` keeps the audit to a modal surface, which covers the page behind it.
const passes = (root?: string) =>
  Effect.gen(function* () {
    expect(
      yield* Effect.promise(() => audit(root === undefined ? { hairline } : { hairline, root })),
    ).toEqual([]);
    expect(inlineOverrides({ sometimes })).toEqual([]);
  });

// A popup at rest: past the first frame @effect/ui-kit marks, and done fading in.
const shown = (popup: () => Element | null | undefined) =>
  eventually(() => {
    const element = popup();

    return element === null || element === undefined
      ? "absent"
      : `${element.hasAttribute("data-starting-style")} ${getComputedStyle(element).opacity}`;
  }, "false 1");

audited("every variant, tone and size of Button passes the audit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Actions, {}, root);

    // The looks have loaded, so the audit measures them and not bare markup.
    const solid = root.querySelector('[data-look="solid neutral md"]') ?? root;

    expect(getComputedStyle(solid).backgroundColor).toBe(colorOf("fg"));
    yield* passes();
  }),
);

for (const state of [
  { name: "empty", props: { email: "" } },
  { name: "filled, with its clear button", props: { email: "ada@example.com" } },
  { name: "invalid, with its error", props: { email: "ada", submitted: true } },
  { name: "large", props: { email: "ada@example.com", size: "lg" } },
] as const) {
  audited(`a Field with an Input passes the audit, ${state.name}`, () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Account, state.props, root);

      const input = page.getByRole("textbox", { name: "Email" }).element();

      // The looks have loaded, so the audit measures them and not bare markup: a bare input
      // has a border.
      expect(getComputedStyle(input).borderTopWidth).toBe("0px");
      expect(root.querySelector("[role=alert]") !== null).toBe(state.name.startsWith("invalid"));
      yield* passes();
    }),
  );
}

audited("every size of control at every density passes the audit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Measures, {}, root);
    expect(root.querySelectorAll("input")).toHaveLength(18);
    yield* passes();
  }),
);

for (const aligned of [false, true]) {
  audited(
    `a Select ${aligned ? "over" : "beside"} its trigger passes the audit, closed and open`,
    () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Region, { open: false, value: "fra1", aligned }, root);

        const trigger = page.getByRole("combobox", { name: "Region" }).element();

        // The looks have loaded, so the audit measures them and not bare markup: a bare button
        // has a border.
        expect(getComputedStyle(trigger).borderTopWidth).toBe("0px");
        yield* passes();

        // Over its trigger, the list covers it, and focus is in the list.
        yield* Effect.promise(() => page.elementLocator(trigger).click());
        yield* shown(() => root.querySelector("[role=listbox]"));
        yield* passes(aligned ? "[popover]" : undefined);

        yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
        yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
      }),
  );
}

audited("a Dialog passes the audit, closed and open", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Project, { open: false }, root);

    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project…" }).element();

    yield* passes();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* shown(() => root.querySelector("dialog h2")?.parentElement?.parentElement);
    // The popup is drawn as the library's raised surface, not as a bare <div>.
    expect(
      getComputedStyle(root.querySelector("dialog [id$=-popup]") ?? root).boxShadow !== "none" ||
        media.forcedColors,
    ).toBe(true);
    yield* passes("dialog");

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* eventually(() => root.querySelector("dialog"), null);
  }),
);

audited("a page with themed regions, a Select and a Dialog passes the audit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Settings, {}, root);

    const region = page.getByRole("combobox", { name: "Region" }).element();
    const remove = page.getByRole("button", { name: "Delete project…" }).element();

    yield* passes();

    // A modal Select keeps the pointer from the page behind its list, as a dialog does.
    yield* Effect.promise(() => page.elementLocator(region).click());
    yield* shown(() => root.querySelector("[role=listbox]"));
    yield* passes("[popover]");
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);

    yield* Effect.promise(() => page.elementLocator(remove).click());
    yield* shown(() => root.querySelector("dialog [id$=-popup]"));
    yield* passes("dialog");
  }),
);
