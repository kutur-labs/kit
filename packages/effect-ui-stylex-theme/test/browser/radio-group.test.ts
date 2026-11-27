// Runs in Chromium: the themed RadioGroup's ring and dot, which key on the `checked`, `readOnly`
// and `disabled` states and on the indicator's transition status.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import { colorOf, container, transitions } from "./page.ts";

const rest = { disabled: false, readOnly: false, validated: false, keepMounted: false };

const radio = (name: string) => page.getByRole("radio", { name });

const dotOf = (name: string) => radio(name).element().querySelector("span");

const edgeOf = (name: string) => getComputedStyle(radio(name).element()).borderTopColor;

it.live("draws the checked radio's edge in the accent, with a round dot in its middle", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, rest, yield* container());

    expect(edgeOf("Team")).toBe(colorOf("control"));
    expect(dotOf("Team")).toBeNull();

    yield* Effect.promise(() => radio("Team").click());
    yield* Effect.promise(() => expect.poll(() => edgeOf("Team")).toBe(colorOf("accent")));
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(dotOf("Team") ?? document.body).opacity).toBe("1"),
    );

    const ring = radio("Team").element().getBoundingClientRect();
    const dot = dotOf("Team")?.getBoundingClientRect();

    expect([ring.width, ring.height]).toEqual([16, 16]);
    expect([dot?.width, dot?.height]).toEqual([7, 7]);
    expect((dot?.left ?? 0) - ring.left).toBe(ring.right - (dot?.right ?? 0));
    expect((dot?.top ?? 0) - ring.top).toBe(ring.bottom - (dot?.bottom ?? 0));
    expect(getComputedStyle(dotOf("Team") ?? document.body).backgroundColor).toBe(
      colorOf("accent"),
    );
    expect(edgeOf("Free")).toBe(colorOf("control"));
  }),
);

it.live("keeps the ring's size beside a label that wraps", () =>
  Effect.gen(function* () {
    const root = yield* container();

    root.style.inlineSize = "6rem";
    yield* BrowserHost.mountEffect(Preferences, rest, root);

    const ring = radio("Enterprise, by invoice").element();
    const label = ring.parentElement?.getBoundingClientRect();

    expect(label?.height).toBeGreaterThan(2 * ring.getBoundingClientRect().height);
    expect(ring.getBoundingClientRect().width).toBe(16);
  }),
);

it.live("fades the dot in, and fades the dot of the radio it leaves out before it goes", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Preferences, rest, yield* container());
    yield* Effect.promise(() => radio("Free").click());
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(dotOf("Free") ?? document.body).opacity).toBe("1"),
    );
    expect(drain()(dotOf("Free"))).toEqual(["opacity 0.15s"]);

    const leaving = dotOf("Free");

    yield* Effect.promise(() => radio("Team").click());
    yield* Effect.promise(() => expect.poll(() => dotOf("Free")).toBeNull());

    const started = drain();

    expect(started(leaving)).toEqual(["opacity 0.15s"]);
    expect(started(dotOf("Team"))).toEqual(["opacity 0.15s"]);
  }),
);

it.live("hides the dot of an unchecked radio that a view keeps mounted", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, { ...rest, keepMounted: true }, yield* container());

    const shown = () =>
      ["Free", "Team", "Enterprise, by invoice"].map(
        (name) => getComputedStyle(dotOf(name) ?? document.body).opacity,
      );

    expect(shown()).toEqual(["0", "0", "0"]);

    yield* Effect.promise(() => radio("Team").click());
    yield* Effect.promise(() => expect.poll(shown).toEqual(["0", "1", "0"]));
  }),
);

it.live("dims a disabled radio and gives a read-only one the default cursor", () =>
  Effect.gen(function* () {
    const looks = () =>
      ["Team", "Enterprise, by invoice"].map((name) => {
        const { opacity, cursor } = getComputedStyle(radio(name).element());

        return `${opacity} ${cursor}`;
      });

    const enabled = yield* container();

    yield* BrowserHost.mountEffect(Preferences, rest, enabled);
    // The last plan is disabled in the group's items.
    expect(looks()).toEqual(["1 pointer", "0.5 not-allowed"]);
    enabled.remove();

    yield* BrowserHost.mountEffect(Preferences, { ...rest, readOnly: true }, yield* container());
    expect(looks()).toEqual(["1 default", "0.5 not-allowed"]);
  }),
);

it.live("stacks its radios, and draws their edges in the danger color in an invalid field", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, { ...rest, validated: true }, yield* container());

    const rings = ["Free", "Team", "Enterprise, by invoice"].map((name) =>
      radio(name).element().getBoundingClientRect(),
    );

    const target = Number.parseFloat(getComputedStyle(radio("Free").element(), "::before").height);

    expect(target).toBeGreaterThanOrEqual(24);
    expect(rings.map((ring) => ring.left)).toEqual(rings.map(() => rings[0]?.left));
    expect((rings[1]?.top ?? 0) - (rings[0]?.top ?? 0)).toBeGreaterThanOrEqual(target);
    expect((rings[2]?.top ?? 0) - (rings[1]?.top ?? 0)).toBeGreaterThanOrEqual(target);

    expect(edgeOf("Free")).toBe(colorOf("danger"));

    // Picked, the field is valid: the checked ring takes the accent, the others their own edge.
    yield* Effect.promise(() => radio("Free").click());
    yield* Effect.promise(() => expect.poll(() => edgeOf("Free")).toBe(colorOf("accent")));
    expect(edgeOf("Team")).toBe(colorOf("control"));
  }),
);
