// Runs in Chromium: the themed ToastProvider's stack, which keys on the state @effect/ui-kit
// gives each toast: where it sits, how a toast enters and leaves, and which toasts show.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { color } from "../../src/tokens.stylex.ts";
import { Notifications } from "../app/notifications.ts";
import { container, media, raised, surfaceOf, transitions } from "./page.ts";

const save = page.getByRole("button", { name: "Save" });

const publish = page.getByRole("button", { name: "Publish" });

// The toasts as the page holds them, the front one first.
const toastsOf = (root: Element) => [...root.querySelectorAll<HTMLElement>("[data-toast-root]")];

const swatch = stylex.create({ danger: { color: color.danger } });

// color.danger as the browser computes it here.
const danger = () => {
  const element = document.body.appendChild(document.createElement("span"));
  element.className = stylex.props(swatch.danger).className ?? "";
  const computed = getComputedStyle(element).color;
  element.remove();

  return computed;
};

// Adds a toast and waits for it to rest at the front of the stack.
const add = (root: Element, button: typeof save, count: number) =>
  Effect.gen(function* () {
    yield* Effect.promise(() => button.click());
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          const toasts = toastsOf(root);

          return `${toasts.length} ${getComputedStyle(toasts[0] ?? root).opacity}`;
        })
        .toBe(`${count} 1`),
    );
  });

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`stacks the toasts in the corner at the end of the last line, ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(Notifications, {}, root);
      yield* add(root, save, 1);

      const [toast] = toastsOf(root);
      const box = toast?.getBoundingClientRect() ?? new DOMRect();

      // space.lg from the bottom and from the end, and no wider than the window leaves room for.
      expect(Math.round(innerHeight - box.bottom)).toBe(16);
      expect(Math.round(dir === "ltr" ? innerWidth - box.right : box.left)).toBe(16);
      expect(Math.round(box.width)).toBe(Math.min(352, innerWidth - 32));
    }),
  );
}

it.live("fades a toast in, and out faster", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Notifications, {}, root);
    yield* add(root, save, 1);

    const [toast] = toastsOf(root);

    // motion.slow on the way in and motion.instant on the way out. Under reduced motion only the
    // fade takes time: the durations follow the root's transition properties.
    const timed = (duration: string) => (media.reducedMotion ? `${duration}, 0s, 0s` : duration);

    expect(drain()(toast)).toContain(`opacity ${timed("0.2s")}`);
    expect(surfaceOf(toast ?? root)).toEqual(raised());

    yield* Effect.promise(() => page.getByRole("button", { name: "Dismiss" }).click());
    yield* Effect.promise(() => expect.poll(() => toastsOf(root).length).toBe(0));

    expect(drain()(toast)).toContain(`opacity ${timed("0.1s")}`);
  }),
);

it.live("stacks each toast above the ones in front of it, at its own height", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Notifications, {}, root);
    yield* add(root, save, 1);
    yield* add(root, save, 2);
    // The front toast has no description, so it is shorter than the two behind it.
    yield* add(root, publish, 3);

    const [front, second, third] = toastsOf(root);

    // space.sm between each toast and the one in front of it, once the stack has slid into place.
    yield* Effect.promise(() =>
      expect
        .poll(() =>
          [second, third].map((toast, index) => {
            const below = [front, second][index]?.getBoundingClientRect().top ?? 0;

            return Math.round(below - (toast?.getBoundingClientRect().bottom ?? 0));
          }),
        )
        .toEqual([8, 8]),
    );
    expect(second?.offsetHeight).toBeGreaterThan(front?.offsetHeight ?? 0);
    expect(Math.round(innerHeight - (front?.getBoundingClientRect().bottom ?? 0))).toBe(16);
  }),
);

it.live("rings the front toast while the keyboard is on the stack itself", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Notifications, {}, root);
    yield* add(root, save, 1);
    yield* add(root, publish, 2);

    const [front = root] = toastsOf(root);
    const viewport = front.parentElement ?? root;

    // F6 moves focus to the stack, which @effect/ui-kit names "Notifications".
    yield* Effect.promise(() => userEvent.keyboard("{F6}"));
    expect(document.activeElement).toBe(viewport);
    expect(getComputedStyle(viewport).outlineStyle).toBe("solid");

    // The ring is drawn around the stack's own box, which the toasts are positioned against and
    // do not fill: it takes the front toast's place, once @effect/ui-kit has measured that toast.
    const boxOf = (element: Element) => {
      const { top, bottom, left, right } = element.getBoundingClientRect();

      return [top, bottom, left, right].map(Math.round);
    };

    yield* Effect.promise(() => expect.poll(() => boxOf(viewport)).toEqual(boxOf(front)));
    expect(front.offsetHeight).toBeGreaterThan(0);

    // Further out than a toast's own ring, which Tab moves to, and inside the room between two.
    expect(getComputedStyle(viewport).outlineOffset).toBe("4px");
    yield* Effect.promise(() => userEvent.tab());
    expect(document.activeElement).toBe(front);
    expect(getComputedStyle(front).outlineOffset).toBe("2px");
  }),
);

it.live("hides a toast past the provider's limit", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Notifications, {}, root);
    yield* add(root, save, 1);
    yield* add(root, save, 2);
    yield* add(root, save, 3);

    const oldest = toastsOf(root).at(-1) ?? root;

    expect(getComputedStyle(oldest).opacity).toBe("1");

    // The provider shows three.
    yield* add(root, save, 4);
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(oldest).opacity).toBe("0"));
    expect(getComputedStyle(oldest).pointerEvents).toBe("none");
  }),
);

it.live("draws the title of an error toast in the danger color", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Notifications, {}, root);
    yield* add(root, save, 1);
    yield* add(root, publish, 2);

    const [failed, saved] = toastsOf(root).map((toast) => toast.querySelector("strong") ?? root);

    expect(getComputedStyle(failed ?? root).color).toBe(danger());

    // Forced colors draw both in the system's text color: the title's words say what failed.
    if (!media.forcedColors) {
      expect(getComputedStyle(saved ?? root).color).not.toBe(danger());
    }
  }),
);
