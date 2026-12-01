// Runs in Chromium: the Avatar as the browser computes it: the picture once it loads, cropped to
// the circle, the initials where it does not, a stack whose gaps show what lies behind it, and
// the sizes, which match a control's in a row.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import { People } from "../app/people.ts";
import { container, eventually, media, drawnOf } from "./page.ts";

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(People, {}, root);

  return root;
});

// The avatars in the group with `id`, in order.
const avatarsIn = (root: Element, id: string) => [
  ...root.querySelectorAll<HTMLElement>(`#${id} > span, #${id} > li > span`),
];

it.live("shows the picture once it loads, cropped to the circle and not squeezed", () =>
  Effect.gen(function* () {
    const root = yield* mounted;
    const [ada] = avatarsIn(root, "list");

    yield* eventually(() => ada?.querySelector("img")?.complete, true);

    const image = ada?.querySelector("img");
    const circle = ada?.getBoundingClientRect();
    const picture = image?.getBoundingClientRect();

    expect(ada?.textContent).toBe("");
    expect(circle?.width).toBe(circle?.height);
    // The picture fills the circle, and its 2:1 source is cut, not squeezed.
    expect([picture?.width, picture?.height]).toEqual([circle?.width, circle?.height]);
    expect(image === null || image === undefined ? "" : getComputedStyle(image).objectFit).toBe(
      "cover",
    );
    expect(getComputedStyle(ada ?? root).borderRadius).toBe("9999px");
  }),
);

it.live("keeps the initials for a person with no picture, and for one whose picture fails", () =>
  Effect.gen(function* () {
    const root = yield* mounted;
    const [ada, grace, alan] = avatarsIn(root, "list");

    // Ada's picture has settled by now, so Alan's has had as long to fail.
    yield* eventually(() => ada?.querySelector("img")?.complete, true);
    expect(grace?.querySelector("img")).toBeNull();
    expect(alan?.querySelector("img")).toBeNull();
    expect([grace?.textContent, alan?.textContent]).toEqual(["GH", "AT"]);
  }),
);

it.live("is as tall as a control of each size, and draws its edge with a shadow", () =>
  Effect.gen(function* () {
    const root = yield* mounted;
    const heights = avatarsIn(root, "sizes").map((avatar) => avatar.getBoundingClientRect().height);

    // Under a finger too: an avatar takes no press, so it keeps its size.
    expect(heights).toEqual((["sm", "md", "lg"] as const).map((size) => drawnOf(size)));

    const [grace] = avatarsIn(root, "named").slice(1);
    const computed = getComputedStyle(grace ?? root);

    expect(computed.borderTopWidth).toBe("0px");

    if (media.forcedColors) expect(computed.outlineStyle).toBe("solid");
    else expect(computed.boxShadow).not.toBe("none");
  }),
);

it.live("overlaps a stacked avatar and cuts the one before it, so no ring hides the page", () =>
  Effect.gen(function* () {
    const root = yield* mounted;
    const [first, second, last] = avatarsIn(root, "stack");
    const a = first?.getBoundingClientRect();
    const b = second?.getBoundingClientRect();

    // A quarter of the avatar.
    expect((a?.right ?? 0) - (b?.left ?? 0)).toBe(drawnOf("md") / 4);
    expect(getComputedStyle(first ?? root).maskImage).toContain("radial-gradient");
    expect(getComputedStyle(last ?? root).maskImage).toBe("none");
  }),
);
