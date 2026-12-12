// Runs in Chromium: RadioGroup's rings as the browser computes them: round, the line square, the
// picked one filled around a centred dot that grows in, its keys and its invalid edge.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  media,
  pairFillOf,
  ringOf,
  settle,
  transitions,
} from "./page.ts";

type Props = typeof Preferences.props.Type;

const mounted = (props: Props = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Preferences, props, root);

    return root;
  });

const radio = (name: string) => page.getByRole("radio", { name, exact: true }).element();

const picked = () =>
  ["Free", "Pro", "Team"].filter((name) => radio(name).getAttribute("aria-checked") === "true");

it.live("draws round rings the line square, the picked one filled around a centred dot", () =>
  Effect.gen(function* () {
    yield* mounted();

    const ring = radio("Free").getBoundingClientRect();
    const dot = radio("Free").querySelector("span")?.getBoundingClientRect();

    expect([ring.width, ring.height]).toEqual([18, 18]);
    expect(getComputedStyle(radio("Pro")).borderTopLeftRadius).toBe("9999px");

    // Under the pointer the fill deepens: the page may lie where the pointer was left.
    if (!radio("Free").matches(":hover")) {
      expect(getComputedStyle(radio("Free")).backgroundColor).toBe(pairFillOf("accent"));
    }

    // 2/5 of the ring on a whole pair of pixels: 8px, 5px from each side.
    expect([dot?.width, dot?.height]).toEqual([8, 8]);
    expect([(dot?.left ?? 0) - ring.left, (dot?.top ?? 0) - ring.top]).toEqual([5, 5]);
    expect(radio("Pro").querySelector("span")).toBeNull();
  }),
);

it.live("grows the dot in on the radio picked, which arrows move and pick", () =>
  Effect.gen(function* () {
    yield* mounted();

    const motion = yield* transitions;

    motion.drain();
    yield* focusByKeyboard(radio("Free"));
    expect(ringOf(radio("Free"))).toBe("outside");
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* eventually(picked, ["Pro"]);
    yield* eventually(() => document.activeElement === radio("Pro"), true);
    // The dot grows in once effect/ui/kit has taken its first frame's attribute off, a frame and
    // a message after it was drawn, and its transitions start on the frame after that.
    yield* eventually(
      () => radio("Pro").querySelector("span")?.hasAttribute("data-starting-style"),
      false,
    );
    yield* settle;

    const dot = radio("Pro").querySelector("span");

    expect(motion.drain()(dot)).toEqual(
      media.reducedMotion ? ["opacity 0.15s"] : ["opacity 0.15s", "scale 0.15s"],
    );
    // The last one's dot leaves once it has faded.
    yield* eventually(() => radio("Free").querySelector("span"), null);
  }),
);

it.live("draws an invalid group's rings and focus ring in the danger color", () =>
  Effect.gen(function* () {
    yield* mounted({ invalid: true });

    expect(
      page.getByRole("radiogroup", { name: "Plan" }).element().getAttribute("aria-invalid"),
    ).toBe("true");

    if (!media.forcedColors) {
      expect(getComputedStyle(radio("Free")).boxShadow).toContain(
        `${colorOf("danger")} 0px 0px 0px 1px`,
      );
    }

    yield* focusByKeyboard(radio("Free"));
    expect(ringOf(radio("Free"), media.forcedColors ? "ring" : "danger")).toBe("outside");
  }),
);

it.live("keeps a read-only group's value under a press and the arrow keys", () =>
  Effect.gen(function* () {
    yield* mounted({ readOnly: true });

    yield* Effect.promise(() => page.getByText("Team", { exact: true }).click());
    yield* focusByKeyboard(radio("Free"));
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* settle;
    expect(picked()).toEqual(["Free"]);
    expect(getComputedStyle(radio("Pro")).cursor).toBe("default");
  }),
);

it.live("dims every ring of a disabled group", () =>
  Effect.gen(function* () {
    yield* mounted({ disabled: true });

    for (const name of ["Free", "Pro", "Team"]) {
      expect(getComputedStyle(radio(name)).opacity, name).toBe("0.5");
    }
  }),
);
