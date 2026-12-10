// Runs in Chromium: `inlineOverrides` on elements of its own, apart from the components the audit
// test runs it on, so that an empty result there is known to mean something.
import type * as Look from "@kutur-kit/strict-css/Look";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { afterEach, expect, it } from "vitest";

import { inlineOverrides } from "../../../src/audit.ts";
import { hovered, placed } from "./inline.css.ts";

const classOf = (look: Look.Free) => Style.bodyClass(look).tokens.join(" ");

// An element with a class and a `style` attribute, as effect/ui/kit leaves a part it places.
const drawn = (looks: ReadonlyArray<Look.Free>, style: string, dir: "ltr" | "rtl" = "ltr") => {
  const element = document.body.appendChild(document.createElement("div"));

  element.id = "probe";
  element.dir = dir;
  element.className = looks.map(classOf).join(" ");
  element.setAttribute("style", style);

  return element;
};

afterEach(() => {
  document.querySelector("#probe")?.remove();
});

const found = (options: Parameters<typeof inlineOverrides>[0] = {}) =>
  inlineOverrides({ root: "#probe", ...options }).map(
    ({ message }) => /^takes ([a-z-]+)/.exec(message)?.[1],
  );

it("reports a class property the style attribute declares, by either of its names", () => {
  // `left` is the inline start of a left-to-right element, and `max-height` the block size of
  // a horizontal one: a look names both logically, and effect/ui/kit writes them physically.
  drawn([placed], "left: 0px; max-height: 100%; --available-height: 100vh");

  expect(new Set(found())).toEqual(new Set(["inset-inline-start", "max-block-size"]));
});

it("reads a logical property in the element's direction", () => {
  drawn([placed], "left: 0px", "rtl");

  expect(found()).toEqual([]);

  document.querySelector("#probe")?.setAttribute("style", "right: 0px");
  expect(found()).toEqual(["inset-inline-start"]);
});

it("counts a rule under a pointer state, and leaves out what `sometimes` names", () => {
  drawn([placed, hovered], "inset: auto; max-height: 100%");

  expect(new Set(found())).toEqual(
    new Set(["inset-inline-start", "max-block-size", "inset-block-start"]),
  );
  expect(found({ sometimes: { "#probe": ["max-block-size", "inset-block-start"] } })).toEqual([
    "inset-inline-start",
  ]);
});

it("reports nothing for a class and a style that set different properties", () => {
  drawn([placed], "position: fixed; margin-left: 0px; --anchor-width: 10px");

  expect(inlineOverrides({ root: "#probe" })).toEqual([]);
});
